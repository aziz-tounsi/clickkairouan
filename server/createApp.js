import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import * as webpush from 'web-push';
import nodemailer from 'nodemailer';
import { PKPass } from 'passkit-generator';
import forge from 'node-forge';

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:welcome@clickairouan.com';
const PUBLIC_APP_URL = process.env.VITE_CLIENT_URL || 'https://clickkairouan.vercel.app';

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
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !subscriptions.length) return 0;
  const body = JSON.stringify(payload);
  const results = await Promise.allSettled(
    subscriptions.map((sub) => webpush.sendNotification(sub, body))
  );
  return results.filter((r) => r.status === 'fulfilled').length;
}

function getEmailProviderInfo() {
  if (process.env.RESEND_API_KEY) {
    return { configured: true, provider: 'resend' };
  }
  if (process.env.SENDGRID_API_KEY) {
    return { configured: true, provider: 'sendgrid' };
  }
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function buildBrandedEmailHtml({ memberName, cardNumber, stamps, stampsRequired, points, title, body, ctaLabel = 'Ouvrir ma carte Fidélité' }) {
  return `
  <div style="margin:0;padding:24px;background:#F6F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#121715;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid rgba(0,63,47,0.1);box-shadow:0 12px 32px rgba(0,63,47,0.08);">
      <div style="background:linear-gradient(135deg,#003F2F 0%,#0E5942 100%);padding:26px 28px;color:#FAF8F3;">
        <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#DFAF71;font-weight:700;">CLICK’AIROUAN CLUB · KAIROUAN</div>
        <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;font-weight:700;">${title}</h1>
      </div>
      <div style="padding:26px 28px;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#27312D;">Bonjour <strong>${memberName || 'cher membre'}</strong>,</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#27312D;">${body}</p>
        <div style="background:#F8F5EE;border:1px solid rgba(188,126,52,0.28);border-radius:18px;padding:16px 18px;margin-bottom:22px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#BC7E34;font-weight:700;">VOTRE CARTE FIDÉLITÉ</div>
          <div style="margin-top:6px;font-size:17px;font-weight:800;color:#003F2F;font-family:ui-monospace,monospace;">${cardNumber || '4821'}</div>
          <div style="margin-top:8px;font-size:13px;color:#3D5A40;font-weight:600;">${stamps || 0} / ${stampsRequired || 10} tampons · ${points || 0} points</div>
        </div>
        <a href="${PUBLIC_APP_URL}" style="display:inline-block;background:#003F2F;color:#DFAF71;text-decoration:none;font-weight:700;font-size:14px;padding:14px 26px;border-radius:999px;">${ctaLabel}</a>
      </div>
      <div style="padding:16px 28px;border-top:1px solid rgba(0,63,47,0.08);font-size:11px;color:#66706B;">
        Rue De La Kasbah, Kairouan · Click’airouan Café & Artisanat
      </div>
    </div>
  </div>`;
}

async function sendMarketingEmail({ to, subject, html, text }) {
  const info = getEmailProviderInfo();
  if (!info.configured || !to) return { sent: false, reason: 'not_configured' };
  const from =
    process.env.EMAIL_FROM ||
    (info.provider === 'resend'
      ? "Click'airouan <onboarding@resend.dev>"
      : process.env.SMTP_USER
      ? `Click'airouan <${process.env.SMTP_USER}>`
      : "Click'airouan <club@clickairouan.com>");

  try {
    if (info.provider === 'resend') {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
      });
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        return { sent: false, reason: `resend_${r.status}: ${errBody.slice(0, 140)}` };
      }
      return { sent: true };
    }
    if (info.provider === 'sendgrid') {
      const r = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: from.match(/<([^>]+)>/)?.[1] || from, name: "Click'airouan" },
          subject,
          content: [
            { type: 'text/plain', value: text || subject },
            { type: 'text/html', value: html },
          ],
        }),
      });
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        return { sent: false, reason: `sendgrid_${r.status}: ${errBody.slice(0, 140)}` };
      }
      return { sent: true };
    }
    if (info.provider === 'smtp') {
      const user = process.env.SMTP_USER;
      const host = process.env.SMTP_HOST || (user?.includes('gmail.com') ? 'smtp.gmail.com' : '');
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({ from, to, subject, text, html });
      return { sent: true };
    }
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : 'send_error' };
  }
  return { sent: false };
}

function classifyMemberSegment(member, cfg) {
  const daysSince = Math.floor(
    (Date.now() - new Date(member.lastVisitAt || member.createdAt || Date.now()).getTime()) / 86400000
  );
  const stampsReq = Number(cfg?.stampsRequired || 10);
  const isNearReward = (member.stamps || 0) >= Math.max(1, stampsReq - 2);
  const isCold = daysSince >= 10;
  const isVip = (member.totalVisits || 0) >= Number(cfg?.frequentVisitsThreshold || 3);
  return { daysSince, isCold, isNearReward, isVip, isEngaged: !isCold };
}

function computeMemberSegments(members = [], cfg = DEFAULT_LOYALTY_CONFIG) {
  let engagedCount = 0;
  let coldCount = 0;
  let nearRewardCount = 0;
  let vipCount = 0;
  for (const m of members) {
    const s = classifyMemberSegment(m, cfg);
    if (s.isCold) coldCount += 1;
    else engagedCount += 1;
    if (s.isNearReward) nearRewardCount += 1;
    if (s.isVip) vipCount += 1;
  }
  return { engagedCount, coldCount, nearRewardCount, vipCount };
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
  const issuerId = String(process.env.GOOGLE_WALLET_ISSUER_ID || '').trim();
  const saRaw = String(process.env.GOOGLE_WALLET_SA_JSON || '').trim();
  if (!issuerId || !saRaw) return null;
  try {
    const parsedStr = saRaw.startsWith('{')
      ? saRaw
      : Buffer.from(saRaw, 'base64').toString('utf8');
    const sa = JSON.parse(parsedStr);
    const privateKey = String(sa.private_key || '').replace(/\\n/g, '\n');
    const classId = `${issuerId}.clickairouan_loyalty_v1`;
    const objectId = `${issuerId}.${member.id.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
    const claims = {
      iss: sa.client_email,
      aud: 'google',
      origins: ['https://clickkairouan.vercel.app'],
      typ: 'savetowallet',
      payload: {
        loyaltyClasses: [
          {
            id: classId,
            issuerName: store?.name || "Click'airouan",
            programName: cfg?.cardTitle || 'Carte Fidélité',
            reviewStatus: 'UNDER_REVIEW',
            programLogo: {
              sourceUri: {
                uri: 'https://clickkairouan.vercel.app/images/brand/clickairouan-icon.png',
              },
            },
            hexBackgroundColor: '#003F2F',
          },
        ],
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
    const sig = signer.sign(privateKey).toString('base64url');
    return `https://pay.google.com/gp/v/save/${header}.${body}.${sig}`;
  } catch {
    return null;
  }
}

let cachedAppleWwdrPem = null;
let cachedAppleJwks = null;
let cachedAppleJwksAt = 0;

function normalizeApplePemOrDer(raw, mode = 'cert') {
  if (!raw) return null;
  const trimmed = String(raw).trim().replace(/\\n/g, '\n');
  if (trimmed.includes('-----BEGIN ')) {
    return trimmed;
  }
  const cleanB64 = trimmed.replace(/\s+/g, '');
  try {
    const decodedBuf = Buffer.from(cleanB64, 'base64');
    const asText = decodedBuf.toString('utf8');
    if (asText.includes('-----BEGIN ')) {
      return asText.trim();
    }
    const derBytes = forge.util.createBuffer(decodedBuf.toString('binary'));
    const asn1 = forge.asn1.fromDer(derBytes);
    if (mode === 'cert') {
      const cert = forge.pki.certificateFromAsn1(asn1);
      return forge.pki.certificateToPem(cert);
    }
    const key = forge.pki.privateKeyFromAsn1(asn1);
    return forge.pki.privateKeyToPem(key);
  } catch {
    return null;
  }
}

function extractCertAndKeyFromP12(p12B64, passphrase = '') {
  if (!p12B64) return null;
  try {
    const clean = String(p12B64).trim().replace(/\s+/g, '');
    const p12Der = forge.util.createBuffer(Buffer.from(clean, 'base64').toString('binary'));
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, passphrase || '');

    let certPem = null;
    let keyPem = null;
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
    if (certBags[0]?.cert) {
      certPem = forge.pki.certificateToPem(certBags[0].cert);
    }
    const shroudedBags =
      p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
        forge.pki.oids.pkcs8ShroudedKeyBag
      ] || [];
    const plainBags = p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || [];
    const keyObj = shroudedBags[0]?.key || plainBags[0]?.key;
    if (keyObj) {
      keyPem = forge.pki.privateKeyToPem(keyObj);
    }
    return certPem && keyPem ? { signerCert: certPem, signerKey: keyPem } : null;
  } catch {
    return null;
  }
}

async function resolveAppleWwdrPem(env = process.env) {
  if (env.APPLE_WWDR_CERT) {
    const parsed = normalizeApplePemOrDer(env.APPLE_WWDR_CERT, 'cert');
    if (parsed) return parsed;
  }
  if (cachedAppleWwdrPem) return cachedAppleWwdrPem;
  const res = await fetch('https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer');
  if (!res.ok) {
    throw new Error('Impossible de télécharger AppleWWDRCAG4.cer — configurez APPLE_WWDR_CERT.');
  }
  const derBuf = Buffer.from(await res.arrayBuffer());
  const asn1 = forge.asn1.fromDer(forge.util.createBuffer(derBuf.toString('binary')));
  cachedAppleWwdrPem = forge.pki.certificateToPem(forge.pki.certificateFromAsn1(asn1));
  return cachedAppleWwdrPem;
}

const FALLBACK_PASS_ICON_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNkSPz/n4EIwDiqkL4KAZw6BxF8c+2xAAAAAElFTkSuQmCC',
  'base64'
);

async function loadPassImageAsset(relPath, remoteUrl) {
  try {
    const diskPath = path.join(process.cwd(), 'public', relPath);
    if (fs.existsSync(diskPath)) {
      return fs.readFileSync(diskPath);
    }
  } catch {
    // fallback to remote fetch
  }
  try {
    const res = await fetch(remoteUrl);
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // fallback to embedded icon
  }
  return FALLBACK_PASS_ICON_PNG;
}

export function isAppleWalletConfigured(env = process.env) {
  const hasIds = Boolean(env.APPLE_PASS_TYPE_ID && env.APPLE_TEAM_ID);
  const hasP12 = Boolean(env.APPLE_PASS_P12_B64);
  const hasPemPair = Boolean(env.APPLE_PASS_CERT && env.APPLE_PASS_KEY);
  return hasIds && (hasP12 || hasPemPair);
}

export async function buildApplePkpassBuffer(member, cfg, store, env = process.env) {
  if (!isAppleWalletConfigured(env)) return null;

  let signerCert = null;
  let signerKey = null;
  let passphrase = env.APPLE_PASS_KEY_PASSPHRASE || '';

  if (env.APPLE_PASS_P12_B64) {
    const p12Creds = extractCertAndKeyFromP12(env.APPLE_PASS_P12_B64, passphrase);
    if (!p12Creds) throw new Error('APPLE_PASS_P12_B64 invalide ou mot de passe incorrect.');
    signerCert = p12Creds.signerCert;
    signerKey = p12Creds.signerKey;
    passphrase = '';
  } else {
    signerCert = normalizeApplePemOrDer(env.APPLE_PASS_CERT, 'cert');
    signerKey = normalizeApplePemOrDer(env.APPLE_PASS_KEY, 'key');
  }

  if (!signerCert || !signerKey) {
    throw new Error('APPLE_PASS_CERT ou APPLE_PASS_KEY invalide (format PEM / Base64 attendu).');
  }

  const wwdr = await resolveAppleWwdrPem(env);
  const [iconBuf, logoBuf] = await Promise.all([
    loadPassImageAsset(
      path.join('images', 'brand', 'clickairouan-icon.png'),
      `${PUBLIC_APP_URL}/images/brand/clickairouan-icon.png`
    ),
    loadPassImageAsset(
      path.join('images', 'brand', 'clickairouan-logo-horizontal.png'),
      `${PUBLIC_APP_URL}/images/brand/clickairouan-logo-horizontal.png`
    ),
  ]);

  const stampsReq = Number(cfg?.stampsRequired || 10);
  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: String(env.APPLE_PASS_TYPE_ID).trim(),
    teamIdentifier: String(env.APPLE_TEAM_ID).trim(),
    serialNumber: String(member.id),
    organizationName: store?.name || "Click'airouan",
    description: cfg?.cardTitle || "Carte Fidélité Click'airouan",
    logoText: store?.name || "Click'airouan",
    foregroundColor: 'rgb(255, 255, 255)',
    backgroundColor: 'rgb(0, 63, 47)',
    labelColor: 'rgb(223, 175, 113)',
    storeCard: {
      headerFields: [
        {
          key: 'points',
          label: 'POINTS',
          value: Number(member.points || 0),
        },
      ],
      primaryFields: [
        {
          key: 'stamps',
          label: 'TAMPONS',
          value: `${member.stamps || 0} / ${stampsReq}`,
        },
      ],
      secondaryFields: [
        {
          key: 'member',
          label: 'MEMBRE',
          value: member.name || 'Membre Club',
        },
        {
          key: 'card',
          label: 'CARTE',
          value: member.cardNumber || '4821',
        },
      ],
      auxiliaryFields: [
        {
          key: 'reward',
          label: 'RÉCOMPENSE',
          value: cfg?.rewardTitle || 'Café Offert',
        },
      ],
      backFields: [
        {
          key: 'visits',
          label: 'Visites cumulées',
          value: String(member.totalVisits || 1),
        },
        {
          key: 'address',
          label: 'Salon & Café',
          value: store?.address || 'Rue De La Kasbah, Kairouan',
        },
        {
          key: 'website',
          label: 'Menu Digital',
          value: PUBLIC_APP_URL,
        },
      ],
    },
    barcodes: [
      {
        format: 'PKBarcodeFormatQR',
        message: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
        messageEncoding: 'iso-8859-1',
        altText: member.cardNumber,
      },
    ],
  };

  const pass = new PKPass(
    {
      'pass.json': Buffer.from(JSON.stringify(passJson)),
      'icon.png': iconBuf,
      'icon@2x.png': iconBuf,
      'logo.png': logoBuf,
      'logo@2x.png': logoBuf,
    },
    {
      wwdr,
      signerCert,
      signerKey,
      ...(passphrase ? { signerKeyPassphrase: passphrase } : {}),
    }
  );

  return pass.getAsBuffer();
}

async function verifyAppleIdentityToken(idToken, expectedAudience) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) return null;
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));

  if (!expectedAudience) {
    return payload;
  }

  const now = Math.floor(Date.now() / 1000);
  if (payload.iss !== 'https://appleid.apple.com' || (payload.exp && payload.exp < now)) {
    throw new Error('Jeton Apple expiré ou émetteur invalide.');
  }
  const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audList.includes(expectedAudience)) {
    throw new Error('Audience Apple Services ID incompatible.');
  }

  if (!cachedAppleJwks || Date.now() - cachedAppleJwksAt > 3600000) {
    const jwksRes = await fetch('https://appleid.apple.com/auth/keys');
    if (jwksRes.ok) {
      const data = await jwksRes.json();
      if (Array.isArray(data.keys)) {
        cachedAppleJwks = data.keys;
        cachedAppleJwksAt = Date.now();
      }
    }
  }
  const matchingKey = (cachedAppleJwks || []).find((k) => k.kid === header.kid);
  if (!matchingKey) {
    throw new Error('Clé publique Apple introuvable.');
  }
  const pubKey = crypto.createPublicKey({ key: matchingKey, format: 'jwk' });
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  const valid = verifier.verify(pubKey, Buffer.from(parts[2], 'base64url'));
  if (!valid) {
    throw new Error('Signature Apple ID Token invalide.');
  }
  return payload;
}

export function createApiApp({ loadDb, saveDb, handleUpload, storageMode = 'persistent', getHealth = null }) {
  const app = express();
  app.set('etag', false);
  app.use(express.json({ limit: '15mb' }));
  const resolveStorageMode = () => (typeof storageMode === 'function' ? storageMode() : storageMode);

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.header('Pragma', 'no-cache');
    res.header('Expires', '0');
    res.header('X-Storage-Mode', resolveStorageMode());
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

  app.post('/api/admin/change-password', async (req, res) => {
    const db = await loadDb();
    const expected = String(db.store?.adminPin || '1234').trim();
    const currentPin = String(req.body?.currentPin || '').trim();
    const newPin = String(req.body?.newPin || '').trim();
    if (!currentPin || currentPin !== expected) {
      return res.status(401).json({ ok: false, error: 'Mot de passe actuel incorrect.' });
    }
    if (newPin.length < 4) {
      return res.status(400).json({ ok: false, error: 'Minimum 4 caractères requis.' });
    }
    db.store = { ...db.store, adminPin: newPin };
    await saveDb(db);
    return res.json({ ok: true });
  });

  app.put('/api/store', async (req, res) => {
    const db = await loadDb();
    const patch = { ...req.body };
    delete patch.adminPin;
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
    const nowIso = new Date().toISOString();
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
      createdAt: req.body.createdAt || nowIso,
      updatedAt: nowIso,
    };
    db.items.push(newItem);
    await saveDb(db);
    res.status(201).json(newItem);
  });

  app.put('/api/items/:id', async (req, res) => {
    const db = await loadDb();
    const idx = db.items.findIndex((it) => it.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Item not found' });
    const nowIso = new Date().toISOString();
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      id: req.params.id,
      price: req.body.price !== undefined ? Number(req.body.price) : db.items[idx].price,
      createdAt: db.items[idx].createdAt || nowIso,
      updatedAt: nowIso,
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

    // 3. Real Apple Sign-In Identity Token JWT (cryptographically verified via Apple JWKS when configured)
    if (!isVerifiedOAuth && req.body.appleIdentityToken) {
      try {
        const expectedAudience = (
          process.env.APPLE_CLIENT_ID ||
          process.env.VITE_APPLE_CLIENT_ID ||
          ''
        ).trim();
        const payload = await verifyAppleIdentityToken(
          req.body.appleIdentityToken,
          expectedAudience || undefined
        );
        if (payload) {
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
      } catch (err) {
        return res.status(401).json({
          error: err instanceof Error ? err.message : 'Jeton Apple invalide.',
        });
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

    if (isNew && member.email && member.notificationsEnabled !== false) {
      const cfg = db.loyaltyConfig;
      sendMarketingEmail({
        to: member.email,
        subject: `Bienvenue au Club Click’airouan — Carte #${member.cardNumber}`,
        text: `Bienvenue ${member.name} ! Votre carte ${member.cardNumber} est active avec ${member.points} points offerts.`,
        html: buildBrandedEmailHtml({
          memberName: member.name,
          cardNumber: member.cardNumber,
          stamps: member.stamps,
          stampsRequired: cfg.stampsRequired,
          points: member.points,
          title: 'Bienvenue au Click’airouan Club',
          body: `Votre carte fidélité digitale est activée avec <strong>+${member.points} points</strong> de bienvenue. À chaque commande sur place, collectez des tampons pour obtenir : <strong>${cfg.rewardTitle}</strong>.`,
        }),
      }).catch(() => {});
    }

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
    const members = [...db.loyaltyMembers]
      .sort((a, b) => new Date(b.lastVisitAt).getTime() - new Date(a.lastVisitAt).getTime())
      .map(sanitizeMember);
    res.json({
      loyaltyConfig: db.loyaltyConfig,
      members,
      notifications: db.loyaltyNotifications,
      segments: computeMemberSegments(db.loyaltyMembers, db.loyaltyConfig),
      emailStatus: getEmailProviderInfo(),
      pushSubscriberCount: (db.pushSubscriptions || []).filter((s) => s.target !== 'admin_staff').length,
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

    const memSubs = db.pushSubscriptions
      .filter((s) => s.target === member.id)
      .map((s) => s.subscription);
    if (memSubs.length > 0 && member.notificationsEnabled !== false) {
      await sendWebPushBatch(memSubs, {
        title: unlockedReward ? 'Récompense prête chez Click’airouan' : '+1 Tampon ajouté',
        body: unlockedReward
          ? `${db.loyaltyConfig.rewardTitle} disponible au comptoir.`
          : `${member.stamps}/${stampsReq} tampons · ${member.points} points.`,
        url: '/',
      });
    }

    if (unlockedReward && member.email && member.notificationsEnabled !== false) {
      sendMarketingEmail({
        to: member.email,
        subject: `Carte complète ! ${db.loyaltyConfig.rewardTitle} vous attend — Click’airouan`,
        text: `Félicitations ${member.name} ! Vous avez débloqué : ${db.loyaltyConfig.rewardTitle}. Présentez votre code QR au comptoir.`,
        html: buildBrandedEmailHtml({
          memberName: member.name,
          cardNumber: member.cardNumber,
          stamps: member.stamps,
          stampsRequired: stampsReq,
          points: member.points,
          title: 'Félicitations ! Boisson Offerte Débloquée',
          body: `Votre fidélité est récompensée : vous venez de débloquer <strong>${db.loyaltyConfig.rewardTitle}</strong>. Présentez votre QR code Click’airouan au comptoir lors de votre prochaine visite.`,
        }),
      }).catch(() => {});
    }

    res.json({ member: sanitizeMember(member), unlockedReward });
  });

  app.post('/api/loyalty/notify', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const targetParam = String(req.body.memberId || 'all');
    const sendEmail = req.body.sendEmail !== false;
    const title = String(req.body.title || 'Offre Spéciale Click’airouan').trim();
    const message = String(req.body.message || '').trim();
    const type = ['birthday', 'streak', 'stamp', 'offer', 'system'].includes(req.body.type)
      ? req.body.type
      : 'offer';

    // Segment targeting ('all' | 'engaged' | 'cold' | 'vip' | 'near_reward' or specific memberId)
    let matchedMembers = [];
    if (['all', 'engaged', 'cold', 'vip', 'near_reward'].includes(targetParam)) {
      matchedMembers = db.loyaltyMembers.filter((m) => {
        if (m.notificationsEnabled === false) return false;
        const seg = classifyMemberSegment(m, db.loyaltyConfig);
        if (targetParam === 'engaged') return seg.isEngaged;
        if (targetParam === 'cold') return seg.isCold;
        if (targetParam === 'vip') return seg.isVip;
        if (targetParam === 'near_reward') return seg.isNearReward;
        return true;
      });
    } else {
      matchedMembers = db.loyaltyMembers.filter((m) => m.id === targetParam);
    }

    const notification = {
      id: `notif_msg_${Date.now()}`,
      memberId: targetParam === 'all' ? 'all' : matchedMembers.length === 1 ? matchedMembers[0].id : 'all',
      type,
      title,
      message,
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.loyaltyNotifications.unshift(notification);
    db.loyaltyNotifications = db.loyaltyNotifications.slice(0, 200);
    await saveDb(db);

    const matchedIds = new Set(matchedMembers.map((m) => m.id));
    const targetSubs = db.pushSubscriptions
      .filter((s) =>
        targetParam === 'all' ? s.target !== 'admin_staff' : matchedIds.has(s.target)
      )
      .map((s) => s.subscription);
    const pushSentCount = await sendWebPushBatch(targetSubs, {
      title,
      body: message,
      url: '/',
    });

    let emailSentCount = 0;
    const emailStatus = getEmailProviderInfo();
    if (sendEmail && emailStatus.configured) {
      const results = await Promise.allSettled(
        matchedMembers
          .filter((m) => m.email && m.notificationsEnabled !== false)
          .map((m) =>
            sendMarketingEmail({
              to: m.email,
              subject: `${title} — Click’airouan Club`,
              text: message,
              html: buildBrandedEmailHtml({
                memberName: m.name,
                cardNumber: m.cardNumber,
                stamps: m.stamps,
                stampsRequired: db.loyaltyConfig.stampsRequired,
                points: m.points,
                title,
                body: message,
              }),
            })
          )
      );
      emailSentCount = results.filter((r) => r.status === 'fulfilled' && r.value?.sent).length;
    }

    res.status(201).json({
      notification,
      targetedCount: matchedMembers.length,
      pushSentCount,
      emailSentCount,
      emailStatus,
    });
  });

  // Automated Email Marketing & Push Retention Flow (Cron + Manual Admin trigger)
  const executeRetentionFlows = async ({ force = false } = {}) => {
    const db = normalizeDb(await loadDb());
    const cfg = db.loyaltyConfig;
    const stampsReq = Number(cfg.stampsRequired || 10);
    const now = Date.now();
    let processed = 0;
    let pushSent = 0;
    let emailsSent = 0;
    let notificationsCreated = 0;

    for (let i = 0; i < db.loyaltyMembers.length; i += 1) {
      const m = { ...db.loyaltyMembers[i] };
      if (m.notificationsEnabled === false) continue;

      const lastCampaignMs = m.lastAutoCampaignAt ? new Date(m.lastAutoCampaignAt).getTime() : 0;
      const daysSinceAuto = lastCampaignMs ? (now - lastCampaignMs) / 86400000 : 999;
      if (!force && daysSinceAuto < 5) continue;

      const seg = classifyMemberSegment(m, cfg);
      const bday = getBirthdayStatus(m.birthday, cfg.birthdayWindowDays);

      let flowTitle = '';
      let flowBody = '';
      let flowType = 'offer';

      if (bday.isBirthdayNear) {
        flowType = 'birthday';
        flowTitle = bday.isBirthdayToday
          ? `Joyeux Anniversaire ${m.name.split(' ')[0]} — Votre cadeau VIP vous attend`
          : `Votre Anniversaire approche : cadeau VIP réservé chez Click’airouan`;
        flowBody = `Pour fêter votre anniversaire${
          bday.isBirthdayToday ? ' aujourd’hui' : ` dans ${bday.daysUntil} jour(s)`
        }, profitez de : ${cfg.birthdayGiftTitle} sur présentation de votre carte QR au comptoir.`;
      } else if (seg.isNearReward && (m.stamps || 0) < stampsReq) {
        const left = stampsReq - (m.stamps || 0);
        flowType = 'streak';
        flowTitle = `Plus que ${left} tampon${left > 1 ? 's' : ''} pour votre boisson offerte`;
        flowBody = `Vous êtes tout près de débloquer : ${cfg.rewardTitle}. Passez prendre un café ou une crêpe cette semaine !`;
      } else if (seg.isCold) {
        flowType = 'offer';
        flowTitle = `On vous attend chez Click’airouan`;
        flowBody = `Cela fait ${seg.daysSince} jours depuis votre dernière visite. Vos ${m.points || 0} points et ${m.stamps || 0}/${stampsReq} tampons vous attendent toujours !`;
      } else if (daysSinceAuto >= 7 || force) {
        flowType = 'offer';
        flowTitle = `Nouvelle sélection barista & crêpes cette semaine`;
        flowBody = `Continuez votre série fidélité (${m.stamps || 0}/${stampsReq} tampons) et cumulez vos points à chaque pause.`;
      }

      if (!flowTitle) continue;
      processed += 1;
      m.lastAutoCampaignAt = new Date().toISOString();
      db.loyaltyMembers[i] = m;

      db.loyaltyNotifications.unshift({
        id: `notif_auto_${Date.now()}_${i}`,
        memberId: m.id,
        type: flowType,
        title: flowTitle,
        message: flowBody,
        read: false,
        createdAt: new Date().toISOString(),
      });
      notificationsCreated += 1;

      const subs = db.pushSubscriptions
        .filter((s) => s.target === m.id)
        .map((s) => s.subscription);
      if (subs.length > 0) {
        pushSent += await sendWebPushBatch(subs, { title: flowTitle, body: flowBody, url: '/' });
      }

      if (m.email) {
        const er = await sendMarketingEmail({
          to: m.email,
          subject: `${flowTitle} — Click’airouan`,
          text: flowBody,
          html: buildBrandedEmailHtml({
            memberName: m.name,
            cardNumber: m.cardNumber,
            stamps: m.stamps,
            stampsRequired: stampsReq,
            points: m.points,
            title: flowTitle,
            body: flowBody,
          }),
        });
        if (er.sent) emailsSent += 1;
      }
    }

    db.loyaltyNotifications = db.loyaltyNotifications.slice(0, 200);
    await saveDb(db);
    return {
      ok: true,
      processed,
      notificationsCreated,
      pushSent,
      emailsSent,
      emailStatus: getEmailProviderInfo(),
      segments: computeMemberSegments(db.loyaltyMembers, db.loyaltyConfig),
    };
  };

  app.get('/api/cron/retention', async (_req, res) => {
    const summary = await executeRetentionFlows({ force: false });
    res.json(summary);
  });

  app.post('/api/loyalty/campaigns/run', async (req, res) => {
    const force = Boolean(req.body?.force ?? true);
    const summary = await executeRetentionFlows({ force });
    res.json(summary);
  });

  app.post('/api/loyalty/test-channels', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const testEmail = req.body?.email ? String(req.body.email).trim() : '';
    const sendEmail = req.body?.sendEmail !== false && Boolean(testEmail);
    const sendPush = req.body?.sendPush !== false;

    const emailProvider = getEmailProviderInfo();
    let emailResult = {
      sent: false,
      provider: emailProvider.provider,
      reason: emailProvider.configured ? 'no_recipient' : 'not_configured',
    };

    if (sendEmail && testEmail) {
      const html = buildBrandedEmailHtml({
        memberName: 'Équipe Click’airouan',
        cardNumber: 'TEST 0000 2026',
        stamps: 5,
        stampsRequired: db.loyaltyConfig.stampsRequired || 10,
        points: 120,
        title: "Test E-mail Marketing Click'airouan",
        body: 'Votre passerelle E-mail fonctionne en production et est prête pour vos campagnes clients.',
      });
      const out = await sendMarketingEmail({
        to: testEmail,
        subject: `Click'airouan — Test E-mail (${emailProvider.provider.toUpperCase()})`,
        html,
        text: "Test E-mail Marketing Click'airouan : connexion réussie.",
      });
      emailResult = {
        sent: Boolean(out.sent),
        provider: emailProvider.provider,
        reason: out.reason || (out.sent ? 'ok' : 'failed'),
      };
    }

    let pushSent = 0;
    const totalPushSubscriptions = (db.pushSubscriptions || []).length;
    if (sendPush && totalPushSubscriptions > 0) {
      const subs = db.pushSubscriptions.map((s) => s.subscription);
      pushSent = await sendWebPushBatch(subs, {
        title: `${db.store.name} · Test Push`,
        body: 'Notification reçue avec succès même navigateur fermé.',
        url: '/',
        tag: 'clickairouan-test-push',
      });
    }

    res.json({
      ok: true,
      email: emailResult,
      push: {
        vapidConfigured: Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY),
        totalSubscriptions: totalPushSubscriptions,
        sent: pushSent,
      },
    });
  });

  app.get('/api/wallet/apple/:memberId.pkpass', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    if (!isAppleWalletConfigured()) {
      return res.status(503).json({
        error:
          'Certificat Apple PassKit (APPLE_PASS_TYPE_ID, APPLE_TEAM_ID et APPLE_PASS_P12_B64 ou APPLE_PASS_CERT + APPLE_PASS_KEY) requis sur le serveur.',
      });
    }
    try {
      const pkBuffer = await buildApplePkpassBuffer(member, db.loyaltyConfig, db.store);
      if (!pkBuffer) {
        return res.status(503).json({ error: 'Apple Wallet non configuré.' });
      }
      res.setHeader('Content-Type', 'application/vnd.apple.pkpass');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="clickairouan-${String(member.cardNumber || member.id).replace(/[^a-z0-9_-]/gi, '')}.pkpass"`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(pkBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erreur génération pass Apple Wallet.',
      });
    }
  });

  app.get('/api/wallet/apple/:memberId', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    if (!member) return res.status(404).json({ error: 'Member not found' });
    const configured = isAppleWalletConfigured();
    res.json({
      platform: 'apple',
      configured,
      passUrl: configured ? `/api/wallet/apple/${encodeURIComponent(member.id)}.pkpass` : null,
      memberId: member.id,
      cardNumber: member.cardNumber,
      qrData: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
      hint: configured
        ? 'PassKit Apple Cartes prêt.'
        : 'Apple Cartes direct est en attente de certification PassKit pour Click’airouan. Fixez dès maintenant votre carte QR sur l’écran d’accueil en 1 geste.',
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
        : 'L’ajout direct Google Wallet est en cours d’activation pour Click’airouan. Fixez dès maintenant votre carte QR sur l’écran d’accueil en 1 geste.',
    });
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await loadDb();
    } catch {
      // keep diagnostics available even if backend load throws
    }
    const extra = typeof getHealth === 'function' ? await getHealth() : {};
    const mode = resolveStorageMode();
    res.setHeader('X-Storage-Mode', mode);
    res.json({ ok: true, storageMode: mode, ...extra });
  });

  app.post('/api/reset', async (_req, res) => {
    const fresh = normalizeDb(await loadDb({ forceReset: true }));
    await saveDb(fresh);
    res.json(fresh);
  });

  return app;
}


