import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from '../server/createApp.js';

const INITIAL_DB_PATH = path.join(process.cwd(), 'server', 'data', 'initial-menu.json');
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

async function loadDb({ forceReset = false } = {}) {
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
  if (hasKv) {
    await kvSet(db);
  } else {
    memoryDb = db;
  }
}

async function handleUpload(dataUrl) {
  // On serverless Vercel without external blob storage, store inline data URL directly in DB
  return dataUrl;
}

const app = createApiApp({
  loadDb,
  saveDb,
  handleUpload,
  storageMode: hasKv ? 'persistent' : 'ephemeral',
});

export default app;
