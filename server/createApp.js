import express from 'express';

const DEFAULT_STORE_EXTRAS = {
  facebookUrl: 'https://www.facebook.com/profile.php?id=61553492957028',
  instagramUrl: 'https://www.instagram.com/clickairouanstore/',
  websiteUrl: 'https://clickairouan.com',
  email: 'welcome@clickairouan.com',
  wifiSsid: "Click'airouan_Guest",
  wifiPassword: 'Kairouan2025',
  developerName: 'Aziz Tounsi',
  developerUrl: 'https://aziz-tounsi.github.io/',
};

const DEFAULT_LOYALTY_CONFIG = {
  enabled: true,
  cardTitle: 'Click’airouan Club',
  cardSubtitle: 'CAFÉ & ARTISANAT · KAIROUAN',
  pointsPerDt: 10,
  stampsRequired: 10,
  rewardTitle: '1 Boisson Barista Offerte',
  birthdayGiftTitle: 'Crêpe ou Latte Offert pour votre Anniversaire',
  birthdayWindowDays: 7,
  frequentVisitsThreshold: 3,
  welcomeBonusPoints: 50,
  offers: [
    {
      id: 'off_welcome',
      title: 'Bienvenue au Club',
      subtitle: '+50 pts offerts dès l’inscription + 1er tampon',
      badge: 'NOUVEAU',
      pointsCost: 0,
    },
    {
      id: 'off_coffee',
      title: '1 Café ou Jus Frais Offert',
      subtitle: 'Dès 10 tampons collectés au comptoir ou sur table',
      badge: '10 TAMPONS',
      pointsCost: 300,
    },
    {
      id: 'off_birthday',
      title: 'Cadeau Anniversaire VIP',
      subtitle: 'Offert la semaine de votre anniversaire sur présentation du QR',
      badge: 'ANNIVERSAIRE',
      pointsCost: 0,
    },
  ],
};

function normalizeDb(raw = {}) {
  const store = {
    ...DEFAULT_STORE_EXTRAS,
    ...(raw.store || {}),
  };
  if (store.address === 'Kairouan, Tunisie') {
    store.address = 'Rue De La Kasbah, Kairouan';
  }
  return {
    store,
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    items: Array.isArray(raw.items) ? raw.items : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    waiterCalls: Array.isArray(raw.waiterCalls) ? raw.waiterCalls : [],
    loyaltyConfig: {
      ...DEFAULT_LOYALTY_CONFIG,
      ...(raw.loyaltyConfig || {}),
      offers: Array.isArray(raw.loyaltyConfig?.offers)
        ? raw.loyaltyConfig.offers
        : DEFAULT_LOYALTY_CONFIG.offers,
    },
    loyaltyMembers: Array.isArray(raw.loyaltyMembers) ? raw.loyaltyMembers : [],
    loyaltyNotifications: Array.isArray(raw.loyaltyNotifications) ? raw.loyaltyNotifications : [],
  };
}

function getBirthdayStatus(birthdayStr, windowDays = 7) {
  if (!birthdayStr || !/^\d{4}-\d{2}-\d{2}$/.test(birthdayStr)) {
    return { hasBirthday: false, daysUntil: null, isBirthdayToday: false, isBirthdayNear: false };
  }
  const [, mStr, dStr] = birthdayStr.split('-');
  const month = Number(mStr) - 1;
  const day = Number(dStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(now.getFullYear(), month, day);
  if (nextBday.getTime() < today.getTime()) {
    nextBday = new Date(now.getFullYear() + 1, month, day);
  }
  const daysUntil = Math.round((nextBday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return {
    hasBirthday: true,
    daysUntil,
    isBirthdayToday: daysUntil === 0,
    isBirthdayNear: daysUntil >= 0 && daysUntil <= windowDays,
  };
}

function getMon0DayIndex() {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

function generateCardNumber() {
  const a = String(Math.floor(1000 + Math.random() * 9000));
  const b = String(Math.floor(1000 + Math.random() * 9000));
  return `4821 ${a} ${b}`;
}

function ensureSmartAlertsForMember(db, member) {
  const alerts = db.loyaltyNotifications || [];
  const cfg = db.loyaltyConfig;
  const bday = getBirthdayStatus(member.birthday, cfg.birthdayWindowDays);
  const yearTag = new Date().getFullYear();

  if (bday.isBirthdayNear) {
    const markerId = `notif_bday_${member.id}_${yearTag}`;
    if (!alerts.some((n) => n.id === markerId)) {
      alerts.unshift({
        id: markerId,
        memberId: member.id,
        type: 'birthday',
        title: bday.isBirthdayToday
          ? `Joyeux Anniversaire ${member.name} !`
          : `Votre anniversaire approche (J-${bday.daysUntil}) !`,
        message: `${cfg.birthdayGiftTitle} chez Click’airouan. Présentez votre QR fidélité au comptoir.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if ((member.totalVisits || 0) >= (cfg.frequentVisitsThreshold || 3)) {
    const streakMarker = `notif_streak_${member.id}_${member.totalVisits}`;
    if (!alerts.some((n) => n.id === streakMarker)) {
      alerts.unshift({
        id: streakMarker,
        memberId: member.id,
        type: 'streak',
        title: `Client Régulier VIP (${member.totalVisits} visites) !`,
        message: `Merci pour votre fidélité ! Plus que ${Math.max(
          1,
          cfg.stampsRequired - (member.stamps || 0)
        )} tampon(s) avant : ${cfg.rewardTitle}.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }
  db.loyaltyNotifications = alerts.slice(0, 200);
  return bday;
}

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
    const db = normalizeDb(await loadDb());
    const { adminPin: _hiddenPin, ...publicStore } = db.store || {};
    res.json({
      store: publicStore,
      categories: [...db.categories].sort((a, b) => a.order - b.order),
      items: [...db.items].sort((a, b) => a.order - b.order),
      loyaltyConfig: db.loyaltyConfig,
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
    const db = normalizeDb(await loadDb());
    res.json(
      [...(db.orders || [])].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
  });

  app.get('/api/orders/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const found = (db.orders || []).find((o) => o.id === req.params.id);
    if (!found) return res.status(404).json({ error: 'Order not found' });
    res.json(found);
  });

  app.post('/api/orders', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const nextNum = 434 + db.orders.length;
    const memberId = req.body.memberId ? String(req.body.memberId).trim() : undefined;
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
      memberId,
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(order);

    let loyaltyAwarded = null;
    if (memberId && db.loyaltyConfig.enabled) {
      const mIdx = db.loyaltyMembers.findIndex((m) => m.id === memberId);
      if (mIdx !== -1) {
        const member = { ...db.loyaltyMembers[mIdx] };
        const ptsPerDt = Number(db.loyaltyConfig.pointsPerDt || 10);
        const stampsReq = Number(db.loyaltyConfig.stampsRequired || 10);
        const pointsEarned = Math.max(5, Math.round(order.total * ptsPerDt));
        member.points = (member.points || 0) + pointsEarned;
        const nextStamp = (member.stamps || 0) + 1;
        let unlockedReward = false;
        if (nextStamp >= stampsReq) {
          member.stamps = 0;
          member.freeRewardsAvailable = (member.freeRewardsAvailable || 0) + 1;
          unlockedReward = true;
          db.loyaltyNotifications.unshift({
            id: `notif_reward_${Date.now()}`,
            memberId: member.id,
            type: 'stamp',
            title: 'Carte complète ! Récompense débloquée',
            message: `Vous avez complété vos ${stampsReq} tampons ! Profitez de : ${db.loyaltyConfig.rewardTitle}.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        } else {
          member.stamps = nextStamp;
          db.loyaltyNotifications.unshift({
            id: `notif_stamp_${Date.now()}`,
            memberId: member.id,
            type: 'stamp',
            title: `+1 Tampon & +${pointsEarned} pts ajoutés`,
            message: `Commande #${order.orderNumber} : vous êtes à ${member.stamps}/${stampsReq} tampons.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
        const checkIns = Array.isArray(member.weekCheckIns)
          ? [...member.weekCheckIns]
          : [false, false, false, false, false, false, false];
        checkIns[getMon0DayIndex()] = true;
        member.weekCheckIns = checkIns;
        member.weekStreak = checkIns.filter(Boolean).length;
        member.totalVisits = (member.totalVisits || 0) + 1;
        member.lastVisitAt = new Date().toISOString();
        db.loyaltyMembers[mIdx] = member;
        ensureSmartAlertsForMember(db, member);
        loyaltyAwarded = { pointsEarned, unlockedReward, member };
      }
    }

    await saveDb(db);
    res.status(201).json({ ...order, loyaltyAwarded });
  });

  app.patch('/api/orders/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = (db.orders || []).findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });
    db.orders[idx] = { ...db.orders[idx], ...req.body };
    await saveDb(db);
    res.json(db.orders[idx]);
  });

  // --- Waiter Calls ---
  app.get('/api/waiter-calls', async (_req, res) => {
    const db = normalizeDb(await loadDb());
    res.json(
      [...db.waiterCalls].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
  });

  app.post('/api/waiter-calls', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const call = {
      id: `wc_${Date.now()}`,
      tableNumber: String(req.body.tableNumber || '04').trim(),
      reason: String(req.body.reason || 'Besoin d’un serveur').trim(),
      note: String(req.body.note || '').trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.waiterCalls.unshift(call);
    db.waiterCalls = db.waiterCalls.slice(0, 100);
    await saveDb(db);
    res.status(201).json(call);
  });

  app.patch('/api/waiter-calls/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = db.waiterCalls.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Waiter call not found' });
    db.waiterCalls[idx] = { ...db.waiterCalls[idx], ...req.body };
    await saveDb(db);
    res.json(db.waiterCalls[idx]);
  });

  app.delete('/api/waiter-calls/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    db.waiterCalls = db.waiterCalls.filter((c) => c.id !== req.params.id);
    await saveDb(db);
    res.json({ ok: true });
  });

  // --- Loyalty / Fidelity Wallet ---
  app.post('/api/loyalty/auth', async (req, res) => {
    const db = normalizeDb(await loadDb());
    let email = String(req.body.email || '').trim().toLowerCase();
    let name = String(req.body.name || '').trim();
    let avatarUrl = req.body.avatarUrl ? String(req.body.avatarUrl) : undefined;
    let provider = req.body.provider === 'google' ? 'google' : 'email';

    if (req.body.googleCredential) {
      try {
        const parts = String(req.body.googleCredential).split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
          if (payload.email) email = String(payload.email).toLowerCase();
          if (payload.name) name = String(payload.name);
          if (payload.picture) avatarUrl = String(payload.picture);
          provider = 'google';
        }
      } catch {
        // ignore invalid credential payload
      }
    }

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Adresse e-mail valide requise' });
    }

    const birthday = req.body.birthday ? String(req.body.birthday).trim() : undefined;
    const phone = req.body.phone ? String(req.body.phone).trim() : undefined;
    const nowIso = new Date().toISOString();

    let member = db.loyaltyMembers.find((m) => m.email.toLowerCase() === email);
    let isNew = false;

    if (!member) {
      isNew = true;
      const checkIns = [false, false, false, false, false, false, false];
      checkIns[getMon0DayIndex()] = true;
      member = {
        id: `mem_${Date.now()}`,
        name: name || email.split('@')[0],
        email,
        phone,
        birthday,
        cardNumber: generateCardNumber(),
        points: Number(db.loyaltyConfig.welcomeBonusPoints || 50),
        stamps: 1,
        freeRewardsAvailable: 0,
        weekCheckIns: checkIns,
        weekStreak: 1,
        totalVisits: 1,
        provider,
        avatarUrl,
        notificationsEnabled: true,
        lastVisitAt: nowIso,
        createdAt: nowIso,
      };
      db.loyaltyMembers.unshift(member);
      db.loyaltyNotifications.unshift({
        id: `notif_welcome_${member.id}`,
        memberId: member.id,
        type: 'offer',
        title: `Bienvenue ${member.name} !`,
        message: `+${member.points} pts & votre 1er tampon offerts sur votre carte Click’airouan.`,
        read: false,
        createdAt: nowIso,
      });
    } else {
      if (name) member.name = name;
      if (birthday) member.birthday = birthday;
      if (phone) member.phone = phone;
      if (avatarUrl) member.avatarUrl = avatarUrl;
      member.provider = provider;
      const checkIns = Array.isArray(member.weekCheckIns)
        ? [...member.weekCheckIns]
        : [false, false, false, false, false, false, false];
      checkIns[getMon0DayIndex()] = true;
      member.weekCheckIns = checkIns;
      member.weekStreak = checkIns.filter(Boolean).length;
      member.lastVisitAt = nowIso;
    }

    const birthdayStatus = ensureSmartAlertsForMember(db, member);
    await saveDb(db);

    const notifications = db.loyaltyNotifications.filter(
      (n) => n.memberId === member.id || n.memberId === 'all'
    );
    res.status(isNew ? 201 : 200).json({
      member,
      loyaltyConfig: db.loyaltyConfig,
      notifications,
      birthdayStatus,
      isNew,
    });
  });

  app.get('/api/loyalty/member/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.id);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const birthdayStatus = ensureSmartAlertsForMember(db, member);
    const notifications = db.loyaltyNotifications.filter(
      (n) => n.memberId === member.id || n.memberId === 'all'
    );
    res.json({
      member,
      loyaltyConfig: db.loyaltyConfig,
      notifications,
      birthdayStatus,
    });
  });

  app.patch('/api/loyalty/member/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = db.loyaltyMembers.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Member not found' });
    const allowed = ['name', 'birthday', 'phone', 'notificationsEnabled'];
    const patch = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    db.loyaltyMembers[idx] = { ...db.loyaltyMembers[idx], ...patch };
    if (req.body.markNotificationsRead) {
      db.loyaltyNotifications = db.loyaltyNotifications.map((n) =>
        n.memberId === req.params.id || n.memberId === 'all' ? { ...n, read: true } : n
      );
    }
    const birthdayStatus = ensureSmartAlertsForMember(db, db.loyaltyMembers[idx]);
    await saveDb(db);
    const notifications = db.loyaltyNotifications.filter(
      (n) => n.memberId === db.loyaltyMembers[idx].id || n.memberId === 'all'
    );
    res.json({
      member: db.loyaltyMembers[idx],
      loyaltyConfig: db.loyaltyConfig,
      notifications,
      birthdayStatus,
    });
  });

  app.get('/api/loyalty/admin', async (_req, res) => {
    const db = normalizeDb(await loadDb());
    res.json({
      loyaltyConfig: db.loyaltyConfig,
      members: [...db.loyaltyMembers].sort(
        (a, b) => new Date(b.lastVisitAt).getTime() - new Date(a.lastVisitAt).getTime()
      ),
      notifications: db.loyaltyNotifications,
    });
  });

  app.put('/api/loyalty/config', async (req, res) => {
    const db = normalizeDb(await loadDb());
    db.loyaltyConfig = {
      ...db.loyaltyConfig,
      ...req.body,
    };
    await saveDb(db);
    res.json(db.loyaltyConfig);
  });

  app.post('/api/loyalty/stamp', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = db.loyaltyMembers.findIndex((m) => m.id === req.body.memberId);
    if (idx === -1) return res.status(404).json({ error: 'Member not found' });

    const member = { ...db.loyaltyMembers[idx] };
    const stampsReq = Number(db.loyaltyConfig.stampsRequired || 10);
    const addStamps = Number(req.body.addStamps ?? 1);
    const addPoints = Number(req.body.addPoints ?? 20);
    const redeemFreeReward = Boolean(req.body.redeemFreeReward);

    let unlockedReward = false;
    if (redeemFreeReward && (member.freeRewardsAvailable || 0) > 0) {
      member.freeRewardsAvailable -= 1;
      db.loyaltyNotifications.unshift({
        id: `notif_redeem_${Date.now()}`,
        memberId: member.id,
        type: 'offer',
        title: 'Récompense utilisée au comptoir',
        message: `Profitez bien de votre cadeau : ${db.loyaltyConfig.rewardTitle} !`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    } else {
      member.points = Math.max(0, (member.points || 0) + addPoints);
      const totalStamps = Math.max(0, (member.stamps || 0) + addStamps);
      if (totalStamps >= stampsReq) {
        member.stamps = totalStamps % stampsReq;
        member.freeRewardsAvailable = (member.freeRewardsAvailable || 0) + Math.floor(totalStamps / stampsReq);
        unlockedReward = true;
      } else {
        member.stamps = totalStamps;
      }
      const checkIns = Array.isArray(member.weekCheckIns)
        ? [...member.weekCheckIns]
        : [false, false, false, false, false, false, false];
      checkIns[getMon0DayIndex()] = true;
      member.weekCheckIns = checkIns;
      member.weekStreak = checkIns.filter(Boolean).length;
      if (addStamps > 0) {
        member.totalVisits = (member.totalVisits || 0) + 1;
      }
      member.lastVisitAt = new Date().toISOString();

      db.loyaltyNotifications.unshift({
        id: `notif_adm_stamp_${Date.now()}`,
        memberId: member.id,
        type: 'stamp',
        title: unlockedReward
          ? 'Carte complète ! Récompense prête'
          : `+${addStamps} tampon & +${addPoints} pts validés`,
        message:
          String(req.body.reason || '').trim() ||
          `Solde actuel : ${member.stamps}/${stampsReq} tampons · ${member.points} pts.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    db.loyaltyMembers[idx] = member;
    ensureSmartAlertsForMember(db, member);
    await saveDb(db);
    res.json({ member, unlockedReward });
  });

  app.post('/api/loyalty/notify', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const notification = {
      id: `notif_msg_${Date.now()}`,
      memberId: String(req.body.memberId || 'all'),
      type: ['birthday', 'streak', 'stamp', 'offer', 'system'].includes(req.body.type)
        ? req.body.type
        : 'offer',
      title: String(req.body.title || 'Offre Spéciale Click’airouan').trim(),
      message: String(req.body.message || '').trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.loyaltyNotifications.unshift(notification);
    db.loyaltyNotifications = db.loyaltyNotifications.slice(0, 200);
    await saveDb(db);
    res.status(201).json(notification);
  });

  app.get('/api/wallet/apple/:memberId', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const configured = Boolean(
      process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_PASS_CERT
    );
    res.json({
      platform: 'apple',
      configured,
      memberId: member.id,
      cardNumber: member.cardNumber,
      qrData: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
      hint: configured
        ? 'Apple Wallet signing ready.'
        : 'Apple Developer Pass Type ID certificate non configuré ; téléchargement de la carte pass haute résolution prêt.',
    });
  });

  app.get('/api/wallet/google/:memberId', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const configured = Boolean(
      process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_SA_JSON
    );
    res.json({
      platform: 'google',
      configured,
      memberId: member.id,
      cardNumber: member.cardNumber,
      qrData: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
      hint: configured
        ? 'Google Wallet Issuer configured.'
        : 'Google Wallet Issuer credentials non configurés ; téléchargement de la carte pass haute résolution prêt.',
    });
  });

  app.post('/api/reset', async (_req, res) => {
    const fresh = normalizeDb(await loadDb({ forceReset: true }));
    await saveDb(fresh);
    res.json(fresh);
  });

  return app;
}

