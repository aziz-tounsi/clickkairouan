import fs from 'node:fs';
import path from 'node:path';
import { get, put } from '@vercel/blob';
import { createClient } from '@supabase/supabase-js';
import { createApiApp } from '../server/createApp.js';

const cleanEnv = (val) => {
  if (!val) return '';
  const s = String(val)
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
  if (!s || s.includes('[SENSITIVE]') || s === 'undefined' || s === 'null') return '';
  return s;
};

const INITIAL_DB_PATH = path.join(process.cwd(), 'server', 'data', 'initial-menu.json');
const BLOB_DB_KEY = 'clickairouan/menu-db.json';
const BLOB_TOKEN = cleanEnv(process.env.BLOB_READ_WRITE_TOKEN);
const hasBlob = Boolean(BLOB_TOKEN);

const SUPABASE_URL = cleanEnv(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
const SUPABASE_KEY = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY);
const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_URL.startsWith('https://') && SUPABASE_KEY);

const supabase = hasSupabase
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const KV_URL = cleanEnv(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL);
const KV_TOKEN = cleanEnv(process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN);
const KV_KEY = 'clickairouan_menu_db_v1';
const hasKv = Boolean(KV_URL && KV_TOKEN);

const IS_ADMIN_MODE = cleanEnv(process.env.VITE_APP_MODE) === 'admin';
const CLIENT_API_ORIGIN = cleanEnv(
  process.env.CLIENT_API_URL || process.env.VITE_CLIENT_URL
).replace(/\/+$/, '');

let memoryDb = null;
let activeStorageMode = hasSupabase ? 'supabase' : hasBlob ? 'vercel-blob' : hasKv ? 'kv' : 'ephemeral';
let supabaseOkCache = null;
let lastSupabaseError = null;

function readInitial() {
  return JSON.parse(fs.readFileSync(INITIAL_DB_PATH, 'utf-8'));
}

async function supabaseGetDb() {
  if (!supabase) return { ok: false, data: null, error: 'not_configured' };
  try {
    const { data, error } = await supabase
      .from('app_snapshots')
      .select('payload')
      .eq('key', 'clickairouan_main')
      .maybeSingle();
    if (error) {
      lastSupabaseError = `${error.code || 'SUPA_ERR'}: ${error.message || 'query_failed'}`.slice(0, 140);
      supabaseOkCache = false;
      return { ok: false, data: null, error: lastSupabaseError };
    }
    lastSupabaseError = null;
    supabaseOkCache = true;
    return { ok: true, data: data?.payload || null, error: null };
  } catch (err) {
    lastSupabaseError = (err instanceof Error ? err.message : String(err)).slice(0, 140);
    supabaseOkCache = false;
    return { ok: false, data: null, error: lastSupabaseError };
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
    lastSupabaseError = `${error.code || 'SUPA_ERR'}: ${error.message || 'upsert_failed'}`.slice(0, 140);
    supabaseOkCache = false;
    throw error;
  }
  lastSupabaseError = null;
  supabaseOkCache = true;
  activeStorageMode = 'supabase';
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
    const result = await get(BLOB_DB_KEY, {
      access: 'private',
      useCache: false,
      token: BLOB_TOKEN,
    });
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
    token: BLOB_TOKEN,
  });
  activeStorageMode = 'vercel-blob';
}

async function loadDb({ forceReset = false } = {}) {
  if (hasSupabase) {
    try {
      if (!forceReset) {
        const supaRes = await supabaseGetDb();
        if (supaRes.ok && supaRes.data) {
          activeStorageMode = 'supabase';
          return supaRes.data;
        }
        if (supaRes.ok && !supaRes.data && hasBlob) {
          // Seamless migration: seed Supabase automatically from existing Blob DB if available!
          const fromBlob = await blobGetDb();
          if (fromBlob) {
            await supabaseSetDb(fromBlob);
            activeStorageMode = 'supabase';
            return fromBlob;
          }
        }
        if (!supaRes.ok) {
          throw new Error(supaRes.error || 'supabase_unavailable');
        }
      }
      const seed = readInitial();
      await supabaseSetDb(seed);
      activeStorageMode = 'supabase';
      return seed;
    } catch {
      // Fallback safely to Blob/KV until supabase/schema.sql has been executed
    }
  }
  if (hasBlob) {
    if (!forceReset) {
      const existing = await blobGetDb();
      if (existing) {
        activeStorageMode = 'vercel-blob';
        return existing;
      }
    }
    const seed = readInitial();
    await blobSetDb(seed);
    return seed;
  }
  if (hasKv) {
    if (!forceReset) {
      const existing = await kvGet();
      if (existing) {
        activeStorageMode = 'kv';
        return existing;
      }
    }
    const seed = readInitial();
    await kvSet(seed);
    activeStorageMode = 'kv';
    return seed;
  }
  if (forceReset || !memoryDb) {
    memoryDb = readInitial();
  }
  activeStorageMode = 'ephemeral';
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
    activeStorageMode = 'kv';
  } else {
    memoryDb = db;
    activeStorageMode = 'ephemeral';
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
    token: BLOB_TOKEN,
  });

  return `/api/media?name=${encodeURIComponent(pathname)}`;
}

const getHealth = () => {
  let supabaseHost = null;
  if (SUPABASE_URL) {
    try {
      supabaseHost = new URL(SUPABASE_URL).hostname;
    } catch {
      supabaseHost = 'invalid_url';
    }
  }
  return {
    isAdminMode: IS_ADMIN_MODE,
    supabaseConfigured: hasSupabase,
    supabaseHost,
    supabaseOk: supabaseOkCache,
    supabaseError: lastSupabaseError,
    blobConfigured: hasBlob,
    proxyOriginConfigured: Boolean(CLIENT_API_ORIGIN),
  };
};

const app = createApiApp({
  loadDb,
  saveDb,
  handleUpload,
  storageMode: () => activeStorageMode,
  getHealth,
});

// Stream private uploaded images cleanly for both client & admin hostings
app.get('/api/media', async (req, res) => {
  try {
    const name = String(req.query.name || '');
    if (!name.startsWith('clickairouan/uploads/')) {
      return res.status(400).json({ error: 'Invalid media path' });
    }
    const result = await get(name, { access: 'private', token: BLOB_TOKEN });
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

async function readProxyBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body) || typeof req.body === 'string') return req.body;
    return JSON.stringify(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

async function proxyToClientOrigin(req, res, origin) {
  try {
    const targetUrl = `${origin}${req.url || '/'}`;
    const body = await readProxyBody(req);
    const headers = {
      'x-ck-proxy': '1',
      accept: String(req.headers.accept || 'application/json'),
    };
    if (body !== undefined) {
      headers['content-type'] = String(req.headers['content-type'] || 'application/json');
    }
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      cache: 'no-store',
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.statusCode = upstream.status;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const upstreamCt = upstream.headers.get('content-type');
    if (upstreamCt) res.setHeader('Content-Type', upstreamCt);
    const upstreamCd = upstream.headers.get('content-disposition');
    if (upstreamCd) res.setHeader('Content-Disposition', upstreamCd);
    const upstreamMode = upstream.headers.get('x-storage-mode') || 'remote';
    res.setHeader('X-Storage-Mode', `proxy-${upstreamMode}`);
    return res.end(buf);
  } catch (err) {
    return res.status(502).json({
      error: `Proxy sync failure: ${err instanceof Error ? err.message : 'network error'}`,
    });
  }
}

export default async function handler(req, res) {
  const urlPath = req.url || '/';
  if (
    IS_ADMIN_MODE &&
    CLIENT_API_ORIGIN &&
    urlPath.startsWith('/api/') &&
    !urlPath.startsWith('/api/health') &&
    req.headers['x-ck-proxy'] !== '1'
  ) {
    let clientHost = '';
    try {
      clientHost = new URL(CLIENT_API_ORIGIN).host;
    } catch {
      clientHost = '';
    }
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
    if (clientHost && clientHost !== reqHost) {
      if (hasSupabase && supabaseOkCache === null) {
        await supabaseGetDb();
      }
      if (!hasSupabase || supabaseOkCache === false) {
        return proxyToClientOrigin(req, res, CLIENT_API_ORIGIN);
      }
    }
  }
  return app(req, res);
}
