import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './createApp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const INITIAL_DB_PATH = path.join(__dirname, 'data', 'initial-menu.json');
const DB_PATH = path.join(__dirname, 'data', 'menu-db.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'public', 'images', 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadDb({ forceReset = false } = {}) {
  if (forceReset || !fs.existsSync(DB_PATH)) {
    const initial = fs.readFileSync(INITIAL_DB_PATH, 'utf-8');
    fs.writeFileSync(DB_PATH, initial, 'utf-8');
    return JSON.parse(initial);
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function saveDb(db) {
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function handleUpload(dataUrl, filename) {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) throw new Error('Unsupported image format');
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const safeBase = String(filename || 'upload')
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 32);
  const outName = `${Date.now()}_${safeBase}.${ext}`;
  const outPath = path.join(UPLOADS_DIR, outName);
  fs.writeFileSync(outPath, Buffer.from(match[2], 'base64'));
  return `/images/uploads/${outName}`;
}

const app = createApiApp({ loadDb, saveDb, handleUpload, storageMode: 'persistent' });

app.use(
  '/images',
  express.static(path.join(ROOT_DIR, 'public', 'images'), {
    maxAge: '1d',
  })
);

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/images')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Click'airouan Menu ready:`);
  console.log(`  Local PC:   http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  Mobile LAN: http://${net.address}:${PORT}`);
      }
    }
  }
});
