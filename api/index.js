import fs from 'node:fs';
import path from 'node:path';
import { get, put } from '@vercel/blob';
import { createClient } from '@supabase/supabase-js';
import { createApiApp } from '../server/createApp.js';

const INITIAL_DB_PATH = path.join(process.cwd(), 'server', 'data', 'initial-menu.json');
const BLOB_DB_KEY = 'clickairouan/menu-db.json';
const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

const supabase = hasSupabase
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KV_KEY = 'clickairouan_menu_db_v1';
const hasKv = Boolean(KV_URL && KV_TOKEN);

let memoryDb = null;

function readInitial() {
  return JSON.parse(fs.readFileSync(INITIAL_DB_PATH, 'utf-8'));
}

async function supabaseGetDb() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('app_snapshots')
      .select('payload')
      .eq('key', 'clickairouan_main')
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

async function supabaseSetDb(db) {
  if (!supabase) return;
  const { error } = await supabase.from('app_snapshots').upsert(
    {
      key: 'clickairouan_main',
      payload: db,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
  if (error) {
    throw error;
  }
}

async function kvGet() {
  const res = await fetch(`${KV_URL}/get/${encodeURIComponent(KV_KEY)}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.result) return null;
  return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
}

async function kvSet(db) {
  await fetch(`${KV_URL}/set/${encodeURIComponent(KV_KEY)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(JSON.stringify(db)),
  });
}

async function blobGetDb() {
  try {
    const result = await get(BLOB_DB_KEY, { access: 'private', useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return await new Response(result.stream).json();
  } catch {
    return null;
  }
}

async function blobSetDb(db) {
  await put(BLOB_DB_KEY, JSON.stringify(db), {
    access: 'private',
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}

async function loadDb({ forceReset = false } = {}) {
  if (hasSupabase) {
    try {
      if (!forceReset) {
        const existing = await supabaseGetDb();
        if (existing) return existing;
        // Seamless migration: seed Supabase automatically from existing Blob DB if available!
        if (hasBlob) {
          const fromBlob = await blobGetDb();
          if (fromBlob) {
            await supabaseSetDb(fromBlob);
            return fromBlob;
          }
        }
      }
      const seed = readInitial();
      await supabaseSetDb(seed);
      return seed;
    } catch {
      // Fallback safely to Blob/KV until supabase/schema.sql has been executed
    }
  }
  if (hasBlob) {
    if (!forceReset) {
      const existing = await blobGetDb();
      if (existing) return existing;
    }
    const seed = readInitial();
    await blobSetDb(seed);
    return seed;
  }
  if (hasKv) {
    if (!forceReset) {
      const existing = await kvGet();
      if (existing) return existing;
    }
    const seed = readInitial();
    await kvSet(seed);
    return seed;
  }
  if (forceReset || !memoryDb) {
    memoryDb = readInitial();
  }
  return memoryDb;
}

async function saveDb(db) {
  if (hasSupabase) {
    try {
      await supabaseSetDb(db);
      return;
    } catch {
      // Fallback safely if app_snapshots table is not created yet
    }
  }
  if (hasBlob) {
    await blobSetDb(db);
  } else if (hasKv) {
    await kvSet(db);
  } else {
    memoryDb = db;
  }
}

async function handleUpload(dataUrl, filename) {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) throw new Error('Unsupported image format');

  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
  const safeBase = String(filename || 'upload')
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 32);

  if (hasSupabase && supabase) {
    const objectPath = `uploads/${Date.now()}_${safeBase}.${ext}`;
    const { error } = await supabase.storage
      .from('clickairouan-media')
      .upload(objectPath, Buffer.from(match[2], 'base64'), {
        contentType,
        upsert: true,
      });
    if (!error) {
      const { data } = supabase.storage.from('clickairouan-media').getPublicUrl(objectPath);
      if (data?.publicUrl) return data.publicUrl;
    }
  }

  if (!hasBlob) return dataUrl;

  const pathname = `clickairouan/uploads/${Date.now()}_${safeBase}.${ext}`;
  await put(pathname, Buffer.from(match[2], 'base64'), {
    access: 'private',
    contentType,
    cacheControlMaxAge: 31536000,
  });

  return `/api/media?name=${encodeURIComponent(pathname)}`;
}

const app = createApiApp({
  loadDb,
  saveDb,
  handleUpload,
  storageMode: hasSupabase ? 'supabase' : hasBlob || hasKv ? 'persistent' : 'ephemeral',
});

// Stream private uploaded images cleanly for both client & admin hostings
app.get('/api/media', async (req, res) => {
  try {
    const name = String(req.query.name || '');
    if (!name.startsWith('clickairouan/uploads/')) {
      return res.status(400).json({ error: 'Invalid media path' });
    }
    const result = await get(name, { access: 'private' });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return res.status(404).end();
    }
    const buf = Buffer.from(await new Response(result.stream).arrayBuffer());
    res.setHeader('Content-Type', result.blob.contentType || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(buf);
  } catch {
    res.status(500).end();
  }
});

export default app;
