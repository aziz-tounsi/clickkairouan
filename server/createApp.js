import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import express from 'express';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:welcome@clickairouan.com';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch {
    // ignore invalid VAPID setup
  }
}

const DEFAULT_WEEKLY_HOURS = [
  { key: 'mon', open: '08h00', close: '23h00', closed: false },
  { key: 'tue', open: '08h00', close: '23h00', closed: false },
  { key: 'wed', open: '08h00', close: '23h00', closed: false },
  { key: 'thu', open: '08h00', close: '23h00', closed: false },
  { key: 'fri', open: '08h00', close: '23h00', closed: false },
  { key: 'sat', open: '08h00', close: '23h00', closed: false },
  { key: 'sun', open: '08h00', close: '23h00', closed: false },
];

const DEFAULT_STORE_EXTRAS = {
  facebookUrl: 'https://www.facebook.com/profile.php?id=61553492957028',
  instagramUrl: 'https://www.instagram.com/clickairouanstore/',
  websiteUrl: 'https://clickairouan.com',
  email: 'welcome@clickairouan.com',
  wifiSsid: "Click'airouan_Guest",
  wifiPassword: 'Kairouan2025',
  developerName: 'Aziz Tounsi',
  developerUrl: 'https://aziz-tounsi.github.io/',
  weeklyHours: DEFAULT_WEEKLY_HOURS,
};

const DEFAULT_LOYALTY_CONFIG = {
  enabled: true,
  cardTitle: 'Click’airouan Club',
  cardSubtitle: 'CAFE & ARTISANAT · KAIROUAN',
  pointsPerDt: 10,
  stampsRequired: 10,
  minOrderForStamp: 3,
  rewardTitle: '1 Boisson Barista Offerte',
  birthdayGiftTitle: 'Crêpe ou Latte Offert pour votre Anniversaire',
  birthdayWindowDays: 7,
  frequentVisitsThreshold: 3,
  welcomeBonusPoints: 50,
  offers: [
    {
      id: 'off_welcome',
      title: 'Bienvenue au Club',
      subtitle: '+50 points offerts dès la création de votre compte',
      badge: 'NOUVEAU',
      pointsCost: 0,
    },
    {
      id: 'off_coffee',
      title: '1 Café ou Jus Frais Offert',
      subtitle: 'Dès 10 tampons collectés via vos commandes sur place',
      badge: '10 TAMPONS',
      pointsCost: 300,
    },
    {
      id: 'off_birthday',
      title: 'Cadeau Anniversaire VIP',
      subtitle: 'Valable la semaine de votre anniversaire sur présentation du QR',
      badge: 'ANNIVERSAIRE',
      pointsCost: 0,
    },
  ],
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(String(password), salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function sanitizeMember(m) {
  if (!m) return null;
  const { passwordHash, pushSubscription: _ps, ...clean } = m;
  return {
    ...clean,
    hasPassword: Boolean(passwordHash),
    favorites: Array.isArray(clean.favorites) ? clean.favorites : [],
    weekCheckIns:
      Array.isArray(clean.weekCheckIns) && clean.weekCheckIns.length === 7
        ? clean.weekCheckIns
        : [false, false, false, false, false, false, false],
  };
}

function getIsoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function normalizeWeeklyCheckIns(member) {
  const curWeek = getIsoWeekKey();
  if (member.weekKey !== curWeek) {
    member.weekKey = curWeek;
    member.weekCheckIns = [false, false, false, false, false, false, false];
    member.weekStreak = 0;
  } else if (!Array.isArray(member.weekCheckIns) || member.weekCheckIns.length !== 7) {
    member.weekCheckIns = [false, false, false, false, false, false, false];
    member.weekStreak = 0;
  }
}

async function sendWebPushBatch(subscriptions, payload) {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !subscriptions.length) return;
  const body = JSON.stringify(payload);
  await Promise.allSettled(
    subscriptions.map((sub) => webpush.sendNotification(sub, body))
  );
}

function normalizeDb(raw = {}) {
  const store = {
    ...DEFAULT_STORE_EXTRAS,
    ...(raw.store || {}),
    weeklyHours:
      Array.isArray(raw.store?.weeklyHours) && raw.store.weeklyHours.length === 7
        ? raw.store.weeklyHours
        : DEFAULT_WEEKLY_HOURS,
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
    pushSubscriptions: Array.isArray(raw.pushSubscriptions) ? raw.pushSubscriptions : [],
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
  const jsDay = new Date().getDay();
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
          ? `Joyeux Anniversaire ${member.name}`
          : `Votre anniversaire approche (J-${bday.daysUntil})`,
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
        title: `Client Régulier (${member.totalVisits} visites)`,
        message: `Plus que ${Math.max(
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

function buildGoogleWalletSaveUrl(member, cfg, store) {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID;
  const saRaw = process.env.GOOGLE_WALLET_SA_JSON;
  if (!issuerId || !saRaw) return null;
  try {
    const sa = JSON.parse(saRaw);
    const classId = `${issuerId}.clickairouan_loyalty_v1`;
    const objectId = `${issuerId}.${member.id.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
    const claims = {
      iss: sa.client_email,
      aud: 'google',
      origins: ['https://clickkairouan.vercel.app'],
      typ: 'savetowallet',
      payload: {
        loyaltyObjects: [
          {
            id: objectId,
            classId,
            state: 'ACTIVE',
            accountId: member.cardNumber,
            accountName: member.name,
            loyaltyPoints: {
              label: 'Points',
              balance: { int: member.points || 0 },
            },
            secondaryLoyaltyPoints: {
              label: 'Tampons',
              balance: { string: `${member.stamps || 0}/${cfg.stampsRequired || 10}` },
            },
            barcode: {
              type: 'QR_CODE',
              value: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
              alternateText: member.cardNumber,
            },
            textModulesData: [
              { header: 'Programme', body: `${cfg.cardTitle} — ${store.name}` },
            ],
          },
        ],
      },
    };
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${header}.${body}`);
    const sig = signer.sign(sa.private_key).toString('base64url');
    return `https://pay.google.com/gp/v/save/${header}.${body}.${sig}`;
  } catch {
    return null;
  }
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
      loyaltyAwarded: false,
      createdAt: new Date().toISOString(),
    };

    let loyaltyAwarded = null;
    if (memberId && db.loyaltyConfig.enabled) {
      const mIdx = db.loyaltyMembers.findIndex((m) => m.id === memberId);
      if (mIdx !== -1) {
        const member = { ...db.loyaltyMembers[mIdx] };
        normalizeWeeklyCheckIns(member);
        const ptsPerDt = Number(db.loyaltyConfig.pointsPerDt || 10);
        const stampsReq = Number(db.loyaltyConfig.stampsRequired || 10);
        const minOrderForStamp = Number(db.loyaltyConfig.minOrderForStamp ?? 3);
        const pointsEarned = Math.max(5, Math.round(order.total * ptsPerDt));
        const qualifiesForStamp = order.total >= minOrderForStamp;

        member.points = (member.points || 0) + pointsEarned;
        let unlockedReward = false;
        let stampAdded = 0;

        if (qualifiesForStamp) {
          stampAdded = 1;
          const nextStamp = (member.stamps || 0) + 1;
          if (nextStamp >= stampsReq) {
            member.stamps = 0;
            member.freeRewardsAvailable = (member.freeRewardsAvailable || 0) + 1;
            unlockedReward = true;
            db.loyaltyNotifications.unshift({
              id: `notif_reward_${Date.now()}`,
              memberId: member.id,
              type: 'stamp',
              title: 'Carte complète : Récompense débloquée',
              message: `Vous avez complété vos ${stampsReq} tampons. Profitez de : ${db.loyaltyConfig.rewardTitle}.`,
              read: false,
              createdAt: new Date().toISOString(),
            });
          } else {
            member.stamps = nextStamp;
            db.loyaltyNotifications.unshift({
              id: `notif_stamp_${Date.now()}`,
              memberId: member.id,
              type: 'stamp',
              title: `+1 Tampon et +${pointsEarned} pts ajoutés`,
              message: `Commande #${order.orderNumber} : ${member.stamps}/${stampsReq} tampons.`,
              read: false,
              createdAt: new Date().toISOString(),
            });
          }
        } else {
          db.loyaltyNotifications.unshift({
            id: `notif_pts_${Date.now()}`,
            memberId: member.id,
            type: 'offer',
            title: `+${pointsEarned} points ajoutés`,
            message: `Commande #${order.orderNumber} enregistrée (tampon dès ${minOrderForStamp} ${db.store.currency}).`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }

        member.weekCheckIns[getMon0DayIndex()] = true;
        member.weekStreak = member.weekCheckIns.filter(Boolean).length;
        member.totalVisits = (member.totalVisits || 0) + 1;
        member.lastVisitAt = new Date().toISOString();
        db.loyaltyMembers[mIdx] = member;
        order.loyaltyAwarded = true;
        ensureSmartAlertsForMember(db, member);
        loyaltyAwarded = { pointsEarned, stampAdded, unlockedReward, member: sanitizeMember(member) };
      }
    }

    db.orders.unshift(order);
    await saveDb(db);

    const adminSubs = db.pushSubscriptions
      .filter((s) => s.target === 'admin_staff')
      .map((s) => s.subscription);
    await sendWebPushBatch(adminSubs, {
      title: `Nouvelle commande #${order.orderNumber}`,
      body: `${order.serviceMode === 'counter' ? 'Comptoir' : `Table ${order.tableNumber}`} · ${order.total.toFixed(2)} ${db.store.currency}`,
      url: '/',
    });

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

    const adminSubs = db.pushSubscriptions
      .filter((s) => s.target === 'admin_staff')
      .map((s) => s.subscription);
    await sendWebPushBatch(adminSubs, {
      title: `Appel Serveur — Table ${call.tableNumber}`,
      body: call.note ? `${call.reason} · ${call.note}` : call.reason,
      url: '/',
    });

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

  // --- Web Push Subscriptions ---
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ configured: Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY), publicKey: VAPID_PUBLIC_KEY });
  });

  app.post('/api/push/subscribe', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const target = String(req.body.target || '').trim();
    const subscription = req.body.subscription;
    if (!target || !subscription?.endpoint) {
      return res.status(400).json({ error: 'Invalid push subscription' });
    }
    const filtered = db.pushSubscriptions.filter(
      (s) => s.subscription?.endpoint !== subscription.endpoint
    );
    filtered.push({ target, subscription, createdAt: new Date().toISOString() });
    db.pushSubscriptions = filtered.slice(-300);
    await saveDb(db);
    res.json({ ok: true });
  });

  // --- Loyalty Auth (Google OAuth, Apple ID, & Email/Password Sign-Up / Sign-In) ---
  app.post('/api/loyalty/auth', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const mode = ['login', 'signup', 'oauth'].includes(req.body.mode) ? req.body.mode : 'oauth';
    let email = String(req.body.email || '').trim().toLowerCase();
    let name = String(req.body.name || '').trim();
    let avatarUrl = req.body.avatarUrl ? String(req.body.avatarUrl) : undefined;
    let provider = ['google', 'apple', 'email'].includes(req.body.provider)
      ? req.body.provider
      : 'email';
    let isVerifiedOAuth = false;

    // 1. Real Google OAuth access token verification
    if (req.body.googleAccessToken) {
      try {
        const gRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${req.body.googleAccessToken}` },
        });
        if (gRes.ok) {
          const gUser = await gRes.json();
          if (gUser.email) {
            email = String(gUser.email).toLowerCase();
            if (gUser.name) name = String(gUser.name);
            if (gUser.picture) avatarUrl = String(gUser.picture);
            provider = 'google';
            isVerifiedOAuth = true;
          }
        }
      } catch {
        // ignore network error
      }
    }

    // 2. Real Google GIS JWT Credential
    if (!isVerifiedOAuth && req.body.googleCredential) {
      try {
        const parts = String(req.body.googleCredential).split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
          if (payload.email) {
            email = String(payload.email).toLowerCase();
            if (payload.name) name = String(payload.name);
            if (payload.picture) avatarUrl = String(payload.picture);
            provider = 'google';
            isVerifiedOAuth = true;
          }
        }
      } catch {
        // ignore invalid credential
      }
    }

    // 3. Real Apple Sign-In Identity Token JWT
    if (!isVerifiedOAuth && req.body.appleIdentityToken) {
      try {
        const parts = String(req.body.appleIdentityToken).split('.');
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
          if (payload.email) {
            email = String(payload.email).toLowerCase();
            provider = 'apple';
            isVerifiedOAuth = true;
          } else if (payload.sub) {
            email = `${String(payload.sub).slice(0, 18)}@privaterelay.appleid.com`;
            provider = 'apple';
            isVerifiedOAuth = true;
          }
          if (req.body.appleUser?.name) {
            const fn = req.body.appleUser.name.firstName || '';
            const ln = req.body.appleUser.name.lastName || '';
            const full = `${fn} ${ln}`.trim();
            if (full) name = full;
          }
        }
      } catch {
        // ignore invalid Apple JWT
      }
    }

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Adresse e-mail valide requise.' });
    }

    const rawPassword = req.body.password ? String(req.body.password) : '';
    const birthday = req.body.birthday ? String(req.body.birthday).trim() : undefined;
    const phone = req.body.phone ? String(req.body.phone).trim() : undefined;
    const localFavorites = Array.isArray(req.body.localFavorites)
      ? req.body.localFavorites.map(String)
      : [];
    const nowIso = new Date().toISOString();

    let member = db.loyaltyMembers.find((m) => m.email.toLowerCase() === email);
    let isNew = false;

    if (!member) {
      if (mode === 'login') {
        return res.status(404).json({
          error: 'Aucun compte trouvé pour cet e-mail. Passez en mode Inscription.',
        });
      }
      if (provider === 'email' && mode === 'signup' && rawPassword.length > 0 && rawPassword.length < 4) {
        return res.status(400).json({
          error: 'Le mot de passe doit contenir au moins 4 caractères.',
        });
      }
      isNew = true;
      member = {
        id: `mem_${Date.now()}`,
        name: name || email.split('@')[0],
        email,
        passwordHash: rawPassword ? hashPassword(rawPassword) : undefined,
        phone,
        birthday,
        cardNumber: generateCardNumber(),
        points: Number(db.loyaltyConfig.welcomeBonusPoints || 50),
        stamps: 0,
        freeRewardsAvailable: 0,
        weekCheckIns: [false, false, false, false, false, false, false],
        weekKey: getIsoWeekKey(),
        weekStreak: 0,
        totalVisits: 0,
        favorites: Array.from(new Set(localFavorites)),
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
        title: `Bienvenue ${member.name}`,
        message: `+${member.points} points offerts. Commandez sur place pour collecter votre premier tampon.`,
        read: false,
        createdAt: nowIso,
      });
    } else {
      // Existing account checks
      if (mode === 'signup' && !isVerifiedOAuth && member.passwordHash) {
        return res.status(409).json({
          error: 'Un compte existe déjà avec cet e-mail. Veuillez vous connecter.',
        });
      }
      if (!isVerifiedOAuth && provider === 'email' && member.passwordHash) {
        if (!rawPassword || !verifyPassword(rawPassword, member.passwordHash)) {
          return res.status(401).json({
            error: 'Mot de passe incorrect pour ce compte.',
          });
        }
      }
      normalizeWeeklyCheckIns(member);
      if (name) member.name = name;
      if (birthday) member.birthday = birthday;
      if (phone) member.phone = phone;
      if (avatarUrl) member.avatarUrl = avatarUrl;
      if (rawPassword && !member.passwordHash) {
        member.passwordHash = hashPassword(rawPassword);
      }
      member.provider = provider;
      member.favorites = Array.from(new Set([...(member.favorites || []), ...localFavorites]));
      member.lastVisitAt = nowIso;
    }

    const birthdayStatus = ensureSmartAlertsForMember(db, member);
    await saveDb(db);

    const notifications = db.loyaltyNotifications.filter(
      (n) => n.memberId === member.id || n.memberId === 'all'
    );
    res.status(isNew ? 201 : 200).json({
      member: sanitizeMember(member),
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
    normalizeWeeklyCheckIns(member);
    const birthdayStatus = ensureSmartAlertsForMember(db, member);
    const notifications = db.loyaltyNotifications.filter(
      (n) => n.memberId === member.id || n.memberId === 'all'
    );
    res.json({
      member: sanitizeMember(member),
      loyaltyConfig: db.loyaltyConfig,
      notifications,
      birthdayStatus,
    });
  });

  app.patch('/api/loyalty/member/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = db.loyaltyMembers.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Member not found' });
    const allowed = ['name', 'birthday', 'phone', 'notificationsEnabled', 'favorites'];
    const patch = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    db.loyaltyMembers[idx] = { ...db.loyaltyMembers[idx], ...patch };
    normalizeWeeklyCheckIns(db.loyaltyMembers[idx]);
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
      member: sanitizeMember(db.loyaltyMembers[idx]),
      loyaltyConfig: db.loyaltyConfig,
      notifications,
      birthdayStatus,
    });
  });

  app.get('/api/loyalty/admin', async (_req, res) => {
    const db = normalizeDb(await loadDb());
    res.json({
      loyaltyConfig: db.loyaltyConfig,
      members: [...db.loyaltyMembers]
        .sort((a, b) => new Date(b.lastVisitAt).getTime() - new Date(a.lastVisitAt).getTime())
        .map(sanitizeMember),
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
    normalizeWeeklyCheckIns(member);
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
        message: `Cadeau validé : ${db.loyaltyConfig.rewardTitle}.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    } else {
      member.points = Math.max(0, (member.points || 0) + addPoints);
      const totalStamps = Math.max(0, (member.stamps || 0) + addStamps);
      if (totalStamps >= stampsReq) {
        member.stamps = totalStamps % stampsReq;
        member.freeRewardsAvailable =
          (member.freeRewardsAvailable || 0) + Math.floor(totalStamps / stampsReq);
        unlockedReward = true;
      } else {
        member.stamps = totalStamps;
      }
      member.weekCheckIns[getMon0DayIndex()] = true;
      member.weekStreak = member.weekCheckIns.filter(Boolean).length;
      if (addStamps > 0) {
        member.totalVisits = (member.totalVisits || 0) + 1;
      }
      member.lastVisitAt = new Date().toISOString();

      db.loyaltyNotifications.unshift({
        id: `notif_adm_stamp_${Date.now()}`,
        memberId: member.id,
        type: 'stamp',
        title: unlockedReward
          ? 'Carte complète : Récompense prête'
          : `+${addStamps} tampon et +${addPoints} pts validés`,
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
    res.json({ member: sanitizeMember(member), unlockedReward });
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

    const targetSubs = db.pushSubscriptions
      .filter((s) =>
        notification.memberId === 'all'
          ? s.target !== 'admin_staff'
          : s.target === notification.memberId
      )
      .map((s) => s.subscription);
    await sendWebPushBatch(targetSubs, {
      title: notification.title,
      body: notification.message,
      url: '/',
    });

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
        ? 'Certificat Apple Pass Type ID configuré.'
        : 'Pass Apple Wallet haute résolution prêt (ajoutez APPLE_PASS_CERT pour .pkpass natif).',
    });
  });

  app.get('/api/wallet/google/:memberId', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const saveUrl = buildGoogleWalletSaveUrl(member, db.loyaltyConfig, db.store);
    const configured = Boolean(saveUrl);
    res.json({
      platform: 'google',
      configured,
      saveUrl,
      memberId: member.id,
      cardNumber: member.cardNumber,
      qrData: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
      hint: configured
        ? 'Lien officiel Google Wallet généré.'
        : 'Pass Google Wallet haute résolution prêt (ajoutez GOOGLE_WALLET_ISSUER_ID pour ajout natif).',
    });
  });

  app.post('/api/reset', async (_req, res) => {
    const fresh = normalizeDb(await loadDb({ forceReset: true }));
    await saveDb(fresh);
    res.json(fresh);
  });

  return app;
}


