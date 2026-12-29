import fs from 'node:fs';
import path from 'node:path';
import { get, put } from '@vercel/blob';
import { createApiApp } from '../server/createApp.js';

const INITIAL_DB_PATH = path.join(process.cwd(), 'server', 'data', 'initial-menu.json');
const BLOB_DB_KEY = 'clickairouan/menu-db.json';
const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KV_KEY = 'clickairouan_menu_db_v1';
const hasKv = Boolean(KV_URL && KV_TOKEN);

let memoryDb = null;

function readInitial() {
  return JSON.parse(fs.readFileSync(INITIAL_DB_PATH, 'utf-8'));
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
  if (!hasBlob) return dataUrl;

  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
  const safeBase = String(filename || 'upload')
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 32);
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
  storageMode: hasBlob || hasKv ? 'persistent' : 'ephemeral',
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
