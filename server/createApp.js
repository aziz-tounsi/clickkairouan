import express from 'express';

export function createApiApp({ loadDb, saveDb, handleUpload, storageMode = 'persistent' }) {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('X-Storage-Mode', storageMode);
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/menu', async (_req, res) => {
    const db = await loadDb();
    const { adminPin: _hiddenPin, ...publicStore } = db.store || {};
    res.json({
      store: publicStore,
      categories: [...db.categories].sort((a, b) => a.order - b.order),
      items: [...db.items].sort((a, b) => a.order - b.order),
    });
  });

  app.post('/api/admin/login', async (req, res) => {
    const db = await loadDb();
    const expected = String(db.store?.adminPin || '1234').trim();
    const provided = String(req.body?.pin || '').trim();
    if (provided && provided === expected) {
      return res.json({ ok: true });
    }
    return res.status(401).json({ ok: false, error: 'Invalid PIN' });
  });

  app.put('/api/store', async (req, res) => {
    const db = await loadDb();
    const patch = { ...req.body };
    if (!patch.adminPin) {
      delete patch.adminPin;
    }
    db.store = { ...db.store, ...patch };
    await saveDb(db);
    const { adminPin: _hiddenPin, ...publicStore } = db.store;
    res.json(publicStore);
  });

  app.post('/api/categories', async (req, res) => {
    const db = await loadDb();
    const maxOrder = db.categories.reduce((m, c) => Math.max(m, c.order || 0), 0);
    const newCat = {
      id: req.body.id || `cat_${Date.now()}`,
      name: String(req.body.name || 'Nouvelle catégorie').trim(),
      order: typeof req.body.order === 'number' ? req.body.order : maxOrder + 1,
      image: req.body.image || '',
      visible: req.body.visible !== false,
    };
    db.categories.push(newCat);
    await saveDb(db);
    res.status(201).json(newCat);
  });

  app.put('/api/categories/:id', async (req, res) => {
    const db = await loadDb();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Category not found' });
    db.categories[idx] = { ...db.categories[idx], ...req.body, id: req.params.id };
    await saveDb(db);
    res.json(db.categories[idx]);
  });

  app.post('/api/categories/reorder', async (req, res) => {
    const db = await loadDb();
    const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
    const map = new Map(orderedIds.map((id, i) => [id, i + 1]));
    db.categories = db.categories.map((c) => ({
      ...c,
      order: map.has(c.id) ? map.get(c.id) : c.order,
    }));
    db.categories.sort((a, b) => a.order - b.order);
    await saveDb(db);
    res.json(db.categories);
  });

  app.delete('/api/categories/:id', async (req, res) => {
    const db = await loadDb();
    db.categories = db.categories.filter((c) => c.id !== req.params.id);
    await saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/items', async (req, res) => {
    const db = await loadDb();
    const maxOrder = db.items.reduce((m, it) => Math.max(m, it.order || 0), 0);
    const newItem = {
      id: req.body.id || `item_${Date.now()}`,
      categoryId: String(req.body.categoryId || db.categories[0]?.id || ''),
      name: String(req.body.name || 'Nouvel article').trim(),
      description: String(req.body.description || '').trim(),
      ingredient: String(req.body.ingredient || '').trim(),
      price: Number(req.body.price) || 0,
      image: req.body.image || '',
      order: typeof req.body.order === 'number' ? req.body.order : maxOrder + 1,
      available: req.body.available !== false,
      isBestseller: Boolean(req.body.isBestseller),
      isNew: Boolean(req.body.isNew),
      rating: Number(req.body.rating) || 4.8,
      variants: Array.isArray(req.body.variants) ? req.body.variants : [],
    };
    db.items.push(newItem);
    await saveDb(db);
    res.status(201).json(newItem);
  });

  app.put('/api/items/:id', async (req, res) => {
    const db = await loadDb();
    const idx = db.items.findIndex((it) => it.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Item not found' });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      id: req.params.id,
      price: req.body.price !== undefined ? Number(req.body.price) : db.items[idx].price,
    };
    await saveDb(db);
    res.json(db.items[idx]);
  });

  app.post('/api/items/reorder', async (req, res) => {
    const db = await loadDb();
    const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
    const map = new Map(orderedIds.map((id, i) => [id, i + 1]));
    db.items = db.items.map((it) => ({
      ...it,
      order: map.has(it.id) ? map.get(it.id) : it.order,
    }));
    db.items.sort((a, b) => a.order - b.order);
    await saveDb(db);
    res.json(db.items);
  });

  app.delete('/api/items/:id', async (req, res) => {
    const db = await loadDb();
    db.items = db.items.filter((it) => it.id !== req.params.id);
    await saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/upload', async (req, res) => {
    try {
      const { dataUrl, filename } = req.body || {};
      if (!dataUrl || typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Missing dataUrl' });
      }
      const url = await handleUpload(dataUrl, filename);
      res.json({ url });
    } catch {
      res.status(500).json({ error: 'Upload failed' });
    }
  });

  app.get('/api/orders', async (_req, res) => {
    const db = await loadDb();
    res.json(
      [...(db.orders || [])].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
  });

  app.post('/api/orders', async (req, res) => {
    const db = await loadDb();
    if (!Array.isArray(db.orders)) db.orders = [];
    const nextNum = 434 + db.orders.length;
    const order = {
      id: `ord_${Date.now()}`,
      orderNumber: nextNum,
      tableNumber: String(req.body.tableNumber || '04'),
      serviceMode: req.body.serviceMode === 'counter' ? 'counter' : 'table',
      items: Array.isArray(req.body.items) ? req.body.items : [],
      note: String(req.body.note || '').trim(),
      subtotal: Number(req.body.subtotal) || 0,
      total: Number(req.body.total) || 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(order);
    await saveDb(db);
    res.status(201).json(order);
  });

  app.patch('/api/orders/:id', async (req, res) => {
    const db = await loadDb();
    const idx = (db.orders || []).findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });
    db.orders[idx] = { ...db.orders[idx], ...req.body };
    await saveDb(db);
    res.json(db.orders[idx]);
  });

  app.post('/api/reset', async (_req, res) => {
    const fresh = await loadDb({ forceReset: true });
    await saveDb(fresh);
    res.json(fresh);
  });

  return app;
}
