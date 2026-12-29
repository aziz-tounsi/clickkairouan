import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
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
  latitude: 35.6769,
  longitude: 10.0965,
  proximityRadiusMeters: 450,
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

// Cafe night-shift closes at 04:30 AM Africa/Tunis (permanent UTC+1, no DST)
const TUNIS_UTC_OFFSET_MS = 3600 * 1000;

export function getLatestDailyResetCutoffMs(nowMs = Date.now()) {
  const tunisNow = new Date(nowMs + TUNIS_UTC_OFFSET_MS);
  let cutoffUtcMs = Date.UTC(
    tunisNow.getUTCFullYear(),
    tunisNow.getUTCMonth(),
    tunisNow.getUTCDate(),
    3, // 04:30 UTC+1 == 03:30 UTC
    30,
    0,
    0
  );
  if (nowMs < cutoffUtcMs) {
    cutoffUtcMs -= 86400000;
  }
  return cutoffUtcMs;
}

export function applyDailyShiftReset(db, nowMs = Date.now()) {
  const cutoffMs = getLatestDailyResetCutoffMs(nowMs);
  const prevOrders = Array.isArray(db.orders) ? db.orders : [];
  const prevCalls = Array.isArray(db.waiterCalls) ? db.waiterCalls : [];

  const nextOrders = prevOrders.filter((o) => {
    const ts = new Date(o?.createdAt || 0).getTime();
    return Number.isFinite(ts) && ts >= cutoffMs;
  });
  const nextCalls = prevCalls.filter((c) => {
    const ts = new Date(c?.createdAt || 0).getTime();
    return Number.isFinite(ts) && ts >= cutoffMs;
  });

  const removedOrders = prevOrders.length - nextOrders.length;
  const removedCalls = prevCalls.length - nextCalls.length;
  if (removedOrders > 0 || removedCalls > 0) {
    db.orders = nextOrders;
    db.waiterCalls = nextCalls;
  }
  const cutoffIso = new Date(cutoffMs).toISOString();
  const markerChanged = db.lastShiftResetCutoff !== cutoffIso;
  if (markerChanged) {
    db.lastShiftResetCutoff = cutoffIso;
  }
  return {
    changed: removedOrders > 0 || removedCalls > 0 || markerChanged,
    removedOrders,
    removedCalls,
    cutoffIso,
  };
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
  const explicitFrom = String(process.env.EMAIL_FROM || '').trim();
  const hasCustomResendFrom = Boolean(
    process.env.RESEND_API_KEY && explicitFrom && !explicitFrom.includes('onboarding@resend.dev')
  );
  if (hasCustomResendFrom) {
    return {
      configured: true,
      provider: 'resend',
      fromAddress: explicitFrom,
      senderIsSandbox: false,
    };
  }
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const fromAddress = explicitFrom || `Click'airouan <${process.env.SMTP_USER}>`;
    return {
      configured: true,
      provider: 'smtp',
      fromAddress,
      senderIsSandbox: false,
    };
  }
  if (process.env.SENDGRID_API_KEY) {
    const fromAddress = explicitFrom || "Click'airouan <club@clickairouan.com>";
    return {
      configured: true,
      provider: 'sendgrid',
      fromAddress,
      senderIsSandbox: false,
    };
  }
  if (process.env.RESEND_API_KEY) {
    const fromAddress = explicitFrom || "Click'airouan <onboarding@resend.dev>";
    return {
      configured: true,
      provider: 'resend',
      fromAddress,
      senderIsSandbox: fromAddress.includes('onboarding@resend.dev'),
    };
  }
  return { configured: false, provider: 'none', fromAddress: '', senderIsSandbox: false };
}

function buildBrandedEmailHtml({
  memberName,
  cardNumber,
  stamps,
  stampsRequired,
  points,
  title,
  body,
  badgeTag = 'CLICK’AIROUAN CLUB',
  ctaLabel = 'Ouvrir ma carte Fidélité',
}) {
  const safeTitle = String(title || 'Click’airouan Club').trim();
  const safeTag = String(badgeTag || 'CLICK’AIROUAN CLUB').trim();
  const req = Math.max(1, Number(stampsRequired || 10));
  const curStamps = Math.max(0, Number(stamps || 0));
  const progressPct = Math.min(100, Math.round((curStamps / req) * 100));
  const totalSlots = Math.min(10, Math.max(5, req));
  let filledCoins = Math.round((curStamps / req) * totalSlots);
  if (curStamps > 0 && filledCoins === 0) filledCoins = 1;
  if (curStamps < req && filledCoins >= totalSlots) filledCoins = totalSlots - 1;
  filledCoins = Math.max(0, Math.min(totalSlots, filledCoins));

  const coinCells = Array.from({ length: totalSlots }, (_, idx) => {
    const active = idx < filledCoins;
    const bg = active ? '#DFAF71' : '#084735';
    const border = active ? '#FFF1D2' : '#2E725D';
    const txt = active ? '#002B20' : '#7AA896';
    const mark = active ? '&#9733;' : String(idx + 1);
    return `<td align="center" style="padding:0 2px;"><div style="width:22px;height:22px;line-height:22px;border-radius:50%;background-color:${bg};border:1px solid ${border};color:${txt};font-size:10px;font-weight:800;text-align:center;">${mark}</div></td>`;
  }).join('');

  const patternUrl = `${PUBLIC_APP_URL}/api/brand/email-pattern.png`;
  const orgSchema = JSON.stringify({
    '@context': 'http://schema.org',
    '@type': 'Organization',
    name: "Click'airouan",
    url: PUBLIC_APP_URL,
    logo: `${PUBLIC_APP_URL}/images/brand/clickairouan-icon.png`,
  });

  return `<!doctype html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <script type="application/ld+json">${orgSchema}</script>
  <style>
    :root { color-scheme: light only; supported-color-schemes: light only; }
    u + .body-wrap .header-cell { background-color: #003F2F !important; }
  </style>
</head>
<body class="body-wrap" style="margin:0;padding:0;background-color:#F2EDE2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#14211C;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#F2EDE2" style="background-color:#F2EDE2;">
    <tr>
      <td align="center" style="padding:22px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FAF7F0" style="max-width:520px;background-color:#FAF7F0;border-radius:24px;overflow:hidden;border:1px solid #D5CEC0;">
          <tr>
            <td class="header-cell" bgcolor="#003F2F" background="${patternUrl}" style="background-color:#003F2F;background-image:url('${patternUrl}');background-repeat:repeat;padding:24px 24px 20px;color:#FFFFFF;border-bottom:2px solid #DFAF71;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="42" valign="middle">
                    <img src="${PUBLIC_APP_URL}/images/brand/clickairouan-icon.png" width="40" height="40" alt="Click'airouan" style="display:block;width:40px;height:40px;border-radius:11px;border:1px solid #DFAF71;background-color:#003F2F;" />
                  </td>
                  <td valign="middle" style="padding-left:12px;">
                    <div style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#DFAF71;font-weight:700;line-height:1.2;">${safeTag}</div>
                    <div style="font-size:12px;color:#FFFFFF;margin-top:2px;line-height:1.2;">Click’airouan · Rue De La Kasbah</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#002B20;border:1px solid #DFAF71;color:#DFAF71;font-size:11px;font-weight:800;">${progressPct}%</span>
                  </td>
                </tr>
              </table>
              <h1 style="margin:16px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.24;font-weight:700;color:#FFFFFF;letter-spacing:-0.01em;">${safeTitle}</h1>
            </td>
          </tr>
          <tr>
            <td bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:26px 24px;">
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#14211C;">Bonjour <strong>${memberName || 'cher membre'}</strong>,</p>
              <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#2E3A35;">${body}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                <tr>
                  <td bgcolor="#002B20" background="${patternUrl}" style="background-color:#002B20;background-image:url('${patternUrl}');background-repeat:repeat;border:1.5px solid #DFAF71;border-radius:18px;padding:18px;color:#FFFFFF;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="font-size:10px;text-transform:uppercase;letter-spacing:0.15em;color:#DFAF71;font-weight:700;">VOTRE PROGRESSION VIP</td>
                        <td align="right" style="font-size:12px;font-weight:800;color:#FFFFFF;">${curStamps} / ${req} tampons</td>
                      </tr>
                    </table>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:12px 0 12px;">
                      <tr>${coinCells}</tr>
                    </table>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #1C5B49;padding-top:10px;">
                      <tr>
                        <td style="font-size:15px;font-weight:800;color:#FFFFFF;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:0.06em;">${cardNumber || '4821'}</td>
                        <td align="right" style="font-size:13px;color:#DFAF71;font-weight:700;">${points || 0} points actifs</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td bgcolor="#003F2F" style="background-color:#003F2F;border-radius:999px;border:1px solid #DFAF71;">
                    <a href="${PUBLIC_APP_URL}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${ctaLabel}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0;font-size:12px;color:#66706B;">À très vite au salon — mentionnez simplement votre nom au comptoir.</p>
            </td>
          </tr>
          <tr>
            <td bgcolor="#F7F4EC" style="background-color:#F7F4EC;padding:14px 24px;border-top:1px solid #E2DDD0;font-size:11px;color:#5A6661;">
              Click’airouan Café &amp; Artisanat · Rue De La Kasbah, Kairouan
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMarketingEmail({ to, subject, html, text }) {
  const info = getEmailProviderInfo();
  if (!info.configured || !to) return { sent: false, reason: 'not_configured' };
  const from = info.fromAddress;
  const replyTo = process.env.EMAIL_REPLY_TO || DEFAULT_STORE_EXTRAS.email;

  try {
    if (info.provider === 'resend') {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], reply_to: replyTo, subject, html, text }),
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
          reply_to: { email: replyTo },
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
      await transporter.sendMail({ from, replyTo, to, subject, text, html });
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

const EMAIL_CAMPAIGN_TEMPLATES = [
  { key: 'morning_espresso', label: 'Matin Espresso', badge: 'MATIN 07H–11H', cadence: 'Quotidien matin' },
  { key: 'afternoon_matcha', label: 'Pause Matcha & Crêpes', badge: 'GOÛTER 14H–18H', cadence: 'Après-midi' },
  { key: 'evening_lounge', label: 'Soirée Kasbah', badge: 'SOIRÉE 19H–23H', cadence: 'Soirée lounge' },
  { key: 'weekend_brunch', label: 'Brunch Week-end', badge: 'WEEK-END', cadence: 'Sam & Dim' },
  { key: 'streak_near', label: 'Proche Cadeau', badge: 'SÉRIE VIP', cadence: '8–9 tampons' },
  { key: 'reward_ready', label: 'Boisson Offerte Prête', badge: 'CADEAU PRÊT', cadence: 'Dès déblocage' },
  { key: 'birthday_vip', label: 'Anniversaire VIP', badge: 'ANNIVERSAIRE', cadence: 'J-7 à J-0' },
  { key: 'winback_cold', label: 'Relance Inactifs', badge: 'RETOUR VIP', cadence: '10+ jours' },
  { key: 'geofence_nearby', label: 'Proximité Café GPS', badge: 'À PROXIMITÉ', cadence: 'Dès approche < 450m' },
];

function getKairouanClock(nowDate = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Tunis',
      hour: 'numeric',
      weekday: 'short',
      hour12: false,
    }).formatToParts(nowDate);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value || nowDate.getHours());
    const wd = (parts.find((p) => p.type === 'weekday')?.value || '').toLowerCase();
    return { hour, isWeekend: wd === 'sat' || wd === 'sun' || wd === 'fri' };
  } catch {
    const hour = (nowDate.getUTCHours() + 1) % 24;
    const day = nowDate.getUTCDay();
    return { hour, isWeekend: day === 0 || day === 5 || day === 6 };
  }
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pickAutoTemplateKey(member, cfg, clock = getKairouanClock()) {
  const stampsReq = Number(cfg?.stampsRequired || 10);
  const seg = classifyMemberSegment(member, cfg);
  const bday = getBirthdayStatus(member.birthday, cfg?.birthdayWindowDays);
  if (bday.isBirthdayNear) return 'birthday_vip';
  if ((member.freeRewardsAvailable || 0) > 0) return 'reward_ready';
  if (seg.isNearReward && (member.stamps || 0) < stampsReq) return 'streak_near';
  if (seg.isCold) return 'winback_cold';

  // Rotate time-based and weekend highlights without repeating the last template
  const pool = [];
  if (clock.isWeekend) pool.push('weekend_brunch');
  if (clock.hour < 12) pool.push('morning_espresso', 'afternoon_matcha');
  else if (clock.hour < 18) pool.push('afternoon_matcha', 'evening_lounge');
  else pool.push('evening_lounge', 'morning_espresso');
  const next = pool.find((k) => k !== member.lastTemplateKey);
  return next || pool[0] || 'morning_espresso';
}

function composeCampaignMessage(
  templateKey,
  member,
  cfg,
  _store,
  clock = getKairouanClock(),
  items = []
) {
  const stampsReq = Math.max(1, Number(cfg?.stampsRequired || 10));
  const stamps = Number(member.stamps || 0);
  const points = Number(member.points || 0);
  const left = Math.max(1, stampsReq - stamps);
  const pct = Math.min(100, Math.round((stamps / stampsReq) * 100));
  const firstName = String(member.name || 'cher membre').split(' ')[0];
  const bday = getBirthdayStatus(member.birthday, cfg?.birthdayWindowDays);
  const seg = classifyMemberSegment(member, cfg);
  const rewardTitle = cfg?.rewardTitle || '1 Boisson Barista Offerte';
  const favItem =
    Array.isArray(items) && Array.isArray(member.favorites)
      ? items.find((it) => member.favorites.includes(it.id))
      : null;
  const habitDrink = favItem ? `votre ${favItem.name} habituel` : 'votre boisson barista habituelle';

  const builders = {
    morning_espresso: () => ({
      flowType: 'offer',
      badgeTag: `STATUT HABITUÉ · ${points} PTS`,
      title: 'Pas pour tout le monde',
      subject: `Pas pour tout le monde — Click’airouan`,
      body: `La nouvelle sélection de torréfaction est prête pour le salon. Mais avec vos <strong>${points} points</strong>, vous faites partie des premiers servis ce matin avant l’affluence. Demandez <strong>${habitDrink}</strong> et mentionnez simplement <strong>${firstName}</strong> au comptoir.`,
      ctaLabel: 'Afficher ma carte VIP',
    }),
    afternoon_matcha: () => ({
      flowType: 'offer',
      badgeTag: `CERCLE MATCHA · ${pct}%`,
      title: `Vous êtes à ${pct}% du chemin`,
      subject: `${pct}% déjà sur votre carte — ${firstName}`,
      body: `<strong>${stamps} tampons remplis</strong>, ${left} à compléter. L’après-midi est calme rue De La Kasbah — passez déguster notre Matcha cérémoniel ou une crêpe chaude. Votre prochaine boisson vous appartient presque déjà.`,
      ctaLabel: 'Voir ma progression',
    }),
    evening_lounge: () => ({
      flowType: 'offer',
      badgeTag: `SALON PRIVÉ · ${points} PTS`,
      title: 'On vous garde la machine chaude',
      subject: `Votre table ce soir, ${firstName}`,
      body: `Vos <strong>${stamps}/${stampsReq} tampons</strong> et <strong>${points} points</strong> gardent votre statut d’habitué intact. Ce soir au salon, aucune promo bruyante — juste votre place réservée et ${habitDrink}. Mentionnez votre nom au bar.`,
      ctaLabel: 'Ouvrir ma carte VIP',
    }),
    weekend_brunch: () => ({
      flowType: 'offer',
      badgeTag: `RITUEL WEEK-END · ${points} PTS`,
      title: 'Réservé aux habitués',
      subject: `Votre rituel week-end vous attend`,
      body: `Nos membres réguliers savent que leur statut compte avant même de commander. Passez savourer un Breakfast ou jus frais pressé ce week-end — vos <strong>${stamps} tampons</strong> continuent d’avancer vers <strong>${rewardTitle}</strong>.`,
      ctaLabel: 'Voir ma carte Fidélité',
    }),
    streak_near: () => ({
      flowType: 'streak',
      badgeTag: `${pct}% ACCOMPLIS · GOAL VIP`,
      title: `Vous avez ${pct}% du chemin`,
      subject: `Vous avez ${pct}% du chemin — ${firstName}`,
      body: `<strong>${stamps} tampons remplis</strong>. ${left} vide${left > 1 ? 's' : ''}. La plupart des clients s’arrêtent juste avant la ligne d’arrivée, et la boisson gratuite reste théorique. Ne soyez pas la majorité : votre <strong>${rewardTitle}</strong> vous appartient déjà, en quelque sorte. Aucune date limite.`,
      ctaLabel: 'Réclamer ma récompense',
    }),
    reward_ready: () => ({
      flowType: 'offer',
      badgeTag: 'CADEAU ACQUIS',
      title: 'Elle vous appartient déjà',
      subject: `Votre boisson est à vous — ${firstName}`,
      body: `Vous avez validé tous vos tampons — votre <strong>${rewardTitle}</strong> est désormais acquise et ne bouge plus. Passez quand vous voulez rue De La Kasbah et citez simplement <strong>${firstName}</strong> au comptoir.`,
      ctaLabel: 'Présenter mon QR',
    }),
    birthday_vip: () => ({
      flowType: 'birthday',
      badgeTag: 'FAMILLE CLICK’AIROUAN',
      title: bday.isBirthdayToday ? `Pour votre journée, ${firstName}` : 'Votre cadeau vous attend',
      subject: `Pour votre journée, ${firstName}`,
      body: `Votre fidélité fait vivre le salon. Pour marquer votre semaine d’anniversaire, <strong>${cfg?.birthdayGiftTitle || 'Crêpe ou Latte Offert'}</strong> vous est offert simplement parce que vous êtes des nôtres. Mentionnez votre prénom au barista.`,
      ctaLabel: 'Récupérer mon cadeau',
    }),
    winback_cold: () => ({
      flowType: 'offer',
      badgeTag: `STATUT VIP · ${points} PTS`,
      title: `Vos ${points} points dorment`,
      subject: `Vos ${points} points n’ont pas disparu`,
      body: `Vos <strong>${points} points</strong> sont toujours sur votre carte (${stamps}/${stampsReq} tampons · ${seg.daysSince}j). Ils n’expirent pas — mais ils dorment. Passez cette semaine pour <strong>${habitDrink}</strong>. Pas une promotion : juste le café que vous preniez avant. Si vous ne venez pas, aucun problème — vos points restent là.`,
      ctaLabel: 'Ouvrir ma carte VIP',
    }),
    geofence_nearby: () => {
      const slotHint =
        clock.hour < 12
          ? habitDrink
          : clock.hour < 18
          ? 'un matcha glacé ou une crêpe chaude'
          : habitDrink;
      const rewardLine =
        (member.freeRewardsAvailable || 0) > 0
          ? `Votre <strong>${rewardTitle}</strong> vous appartient déjà — mentionnez simplement <strong>${firstName}</strong> au bar.`
          : `Vous avez déjà fait <strong>${pct}% du chemin</strong> (${stamps}/${stampsReq} tampons). Passez si l’envie vous prend — aucune date limite.`;
      return {
        flowType: 'offer',
        badgeTag: `À PROXIMITÉ · ${pct}%`,
        title: `${pct}% déjà sur votre carte`,
        subject: `Vous passez tout près, ${firstName}`,
        body: `Vous approchez de la rue De La Kasbah — on vous garde la machine chaude pour <strong>${slotHint}</strong>. ${rewardLine}`,
        ctaLabel: 'Présenter ma carte',
      };
    },
  };

  const fn = builders[templateKey] || builders.morning_espresso;
  return { templateKey, ...fn() };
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
    lastShiftResetCutoff: raw.lastShiftResetCutoff || null,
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
    const resolvedLogoUri = (() => {
      const custom = String(store?.iconUrl || '').trim();
      if (custom.startsWith('https://')) return custom;
      if (custom.startsWith('/')) return `${PUBLIC_APP_URL}${custom}`;
      return `${PUBLIC_APP_URL}/images/brand/clickairouan-icon.png`;
    })();
    const stampsReq = Number(cfg?.stampsRequired || 10);
    const heroClassUri = `${PUBLIC_APP_URL}/api/wallet/google/hero.png`;
    const heroObjectUri = `${PUBLIC_APP_URL}/api/wallet/google/hero/${encodeURIComponent(member.id)}.png?s=${Number(member.stamps || 0)}&r=${stampsReq}`;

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
                uri: resolvedLogoUri,
              },
            },
            heroImage: {
              sourceUri: {
                uri: heroClassUri,
              },
              contentDescription: {
                defaultValue: {
                  language: 'fr',
                  value: `${store?.name || "Click'airouan"} — Carte Privilège Kairouan`,
                },
              },
            },
            hexBackgroundColor: '#003829',
            locations: [
              {
                latitude: Number(store?.latitude || DEFAULT_STORE_EXTRAS.latitude),
                longitude: Number(store?.longitude || DEFAULT_STORE_EXTRAS.longitude),
              },
            ],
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
              balance: { string: `${member.stamps || 0}/${stampsReq}` },
            },
            heroImage: {
              sourceUri: {
                uri: heroObjectUri,
              },
              contentDescription: {
                defaultValue: {
                  language: 'fr',
                  value: `${member.stamps || 0}/${stampsReq} tampons Café Privilège`,
                },
              },
            },
            barcode: {
              type: 'QR_CODE',
              value: `CLICKAIROUAN:${member.id}:${member.cardNumber}`,
              alternateText: member.cardNumber,
            },
            textModulesData: [
              { header: 'Programme', body: `${cfg.cardTitle} — ${store.name}` },
              { header: 'Récompense', body: cfg?.rewardTitle || 'Café Offert' },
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

function isValidPngBuffer(buf) {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

async function loadPassImageAsset(relPath, remoteUrl, customUrl = '') {
  const custom = String(customUrl || '').trim();
  if (custom) {
    try {
      if (custom.startsWith('data:image/png;base64,')) {
        const buf = Buffer.from(custom.slice('data:image/png;base64,'.length), 'base64');
        if (isValidPngBuffer(buf)) return buf;
      } else if (custom.startsWith('/')) {
        const normalizedRel = path.normalize(custom.replace(/^\/+/, ''));
        if (!normalizedRel.startsWith('..')) {
          const publicRoot = path.resolve(process.cwd(), 'public');
          const diskPath = path.resolve(publicRoot, normalizedRel);
          if (diskPath.startsWith(publicRoot) && fs.existsSync(diskPath)) {
            const diskBuf = fs.readFileSync(diskPath);
            if (isValidPngBuffer(diskBuf)) return diskBuf;
          }
        }
        const res = await fetch(`${PUBLIC_APP_URL}${custom}`);
        if (res.ok) {
          const fetchedBuf = Buffer.from(await res.arrayBuffer());
          if (isValidPngBuffer(fetchedBuf)) return fetchedBuf;
        }
      } else if (custom.startsWith('https://')) {
        const res = await fetch(custom);
        if (res.ok) {
          const fetchedBuf = Buffer.from(await res.arrayBuffer());
          if (isValidPngBuffer(fetchedBuf)) return fetchedBuf;
        }
      }
    } catch {
      // fall through to bundled defaults
    }
  }

  try {
    const diskPath = path.join(process.cwd(), 'public', relPath);
    if (fs.existsSync(diskPath)) {
      const buf = fs.readFileSync(diskPath);
      if (isValidPngBuffer(buf)) return buf;
    }
  } catch {
    // fallback to remote fetch
  }
  try {
    const res = await fetch(remoteUrl);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (isValidPngBuffer(buf)) return buf;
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

const PNG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = PNG_CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const rowBytes = width * 4;
  const raw = Buffer.allocUnsafe(height * (1 + rowBytes));
  for (let y = 0; y < height; y += 1) {
    const dst = y * (1 + rowBytes);
    raw[dst] = 0;
    rgba.copy(raw, dst + 1, y * rowBytes, (y + 1) * rowBytes);
  }
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function roundedRectSdf(px, py, x0, y0, x1, y1, radius) {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  const hx = (x1 - x0) * 0.5 - radius;
  const hy = (y1 - y0) * 0.5 - radius;
  const dx = Math.max(Math.abs(px - cx) - hx, 0);
  const dy = Math.max(Math.abs(py - cy) - hy, 0);
  return Math.hypot(dx, dy) - radius;
}

export function renderAppleWalletStripPng(stamps, stampsReq, width, height, options = {}) {
  const s = width / 375;
  const rgba = Buffer.allocUnsafe(width * height * 4);
  const req = Math.max(1, Number(stampsReq) || 10);
  const rawStamps = Math.max(0, Number(stamps) || 0);
  const totalSlots = Math.min(10, Math.max(5, req));
  let filled = Math.round((rawStamps / req) * totalSlots);
  if (rawStamps > 0 && filled === 0) filled = 1;
  if (rawStamps < req && filled >= totalSlots) filled = totalSlots - 1;
  filled = Math.max(0, Math.min(totalSlots, filled));

  const isHero = options?.mode === 'hero';
  const cols = totalSlots <= 6 ? 3 : totalSlots <= 8 ? 4 : 5;
  const rows = Math.ceil(totalSlots / cols);
  const trayX0 = (isHero ? 32 : 160) * s;
  const trayX1 = (isHero ? 343 : 359) * s;
  const trayY0 = 14 * s;
  const trayY1 = 109 * s;
  const trayR = 14 * s;

  const padX = (isHero ? 32 : 23) * s;
  const padY = 23 * s;
  const stepX = cols > 1 ? (trayX1 - trayX0 - padX * 2) / (cols - 1) : 0;
  const stepY = rows > 1 ? (trayY1 - trayY0 - padY * 2) / (rows - 1) : 0;
  const tileHalf = (isHero ? (cols <= 4 ? 15.2 : 13.6) : cols <= 4 ? 12.2 : 10.6) * s;
  const tileR = tileHalf * 0.42;
  const beanCos = Math.cos(-0.49);
  const beanSin = Math.sin(-0.49);
  const latticePeriod = 26 * s;

  const tiles = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    tiles.push({
      cx: trayX0 + padX + col * stepX,
      cy: trayY0 + padY + row * stepY,
      filled: i < filled,
    });
  }

  for (let y = 0; y < height; y += 1) {
    const ny = y / height;
    const isHairline = y < 1.25 * s || y >= height - 1.25 * s;
    for (let x = 0; x < width; x += 1) {
      const nx = x / width;
      const diag = clamp01(nx * 0.62 + ny * 0.38);

      // Emerald velvet (#003829 -> #093024) transitioning toward roasted espresso (#3C2417 -> #5C3723)
      let r;
      let g;
      let b;
      if (diag < 0.52) {
        const t = diag / 0.52;
        r = 0 + 9 * t;
        g = 56 - 8 * t;
        b = 41 - 5 * t;
      } else if (diag < 0.85) {
        const t = (diag - 0.52) / 0.33;
        r = 9 + 51 * t;
        g = 48 - 12 * t;
        b = 36 - 13 * t;
      } else {
        const t = (diag - 0.85) / 0.15;
        r = 60 + 32 * t;
        g = 36 + 19 * t;
        b = 23 + 12 * t;
      }

      // Warm champagne spotlight centered around the stamp board
      const glowCenter = isHero ? 0.5 : 0.73;
      const gdx = (nx - glowCenter) * 1.35;
      const gdy = ny - 0.45;
      const glow = clamp01(1 - Math.hypot(gdx, gdy) * 1.35);
      const glowSq = glow * glow;
      r += glowSq * 24;
      g += glowSq * 17;
      b += glowSq * 7;

      // Kairouan diamond lattice weave & concentric gold corner filigree arcs
      const u = (x + y) % latticePeriod;
      const v = ((x - y) % latticePeriod + latticePeriod) % latticePeriod;
      const latDist = Math.min(u, latticePeriod - u, v, latticePeriod - v);
      const latAlpha = clamp01(0.8 * s - latDist) * 0.065;
      const dTL = Math.hypot(x, y) / s;
      const dBR = Math.hypot(width - x, height - y) / s;
      let arcCov = 0;
      const rings = [28, 44, 60];
      for (let k = 0; k < rings.length; k += 1) {
        arcCov = Math.max(
          arcCov,
          clamp01(0.95 - Math.abs(dTL - rings[k])),
          clamp01(0.95 - Math.abs(dBR - rings[k]))
        );
      }
      const filigree = Math.min(0.22, latAlpha + arcCov * 0.14);
      if (filigree > 0) {
        r = r * (1 - filigree) + 223 * filigree;
        g = g * (1 - filigree) + 175 * filigree;
        b = b * (1 - filigree) + 113 * filigree;
      }

      if (isHairline) {
        r = r * 0.54 + 223 * 0.46;
        g = g * 0.54 + 175 * 0.46;
        b = b * 0.54 + 113 * 0.46;
      }

      if (
        x >= trayX0 - 4 * s &&
        x <= trayX1 + 4 * s &&
        y >= trayY0 - 4 * s &&
        y <= trayY1 + 4 * s
      ) {
        const tsdf = roundedRectSdf(x, y, trayX0, trayY0, trayX1, trayY1, trayR);
        const insideTray = clamp01(0.5 - tsdf);
        if (insideTray > 0) {
          const borderAlpha = clamp01(1 - Math.abs(tsdf + 0.65 * s) / (1.2 * s));
          r = r * (1 - 0.54 * insideTray) + 10 * (0.54 * insideTray);
          g = g * (1 - 0.54 * insideTray) + 24 * (0.54 * insideTray);
          b = b * (1 - 0.54 * insideTray) + 18 * (0.54 * insideTray);

          const ba = borderAlpha * 0.46;
          r = r * (1 - ba) + 223 * ba;
          g = g * (1 - ba) + 175 * ba;
          b = b * (1 - ba) + 113 * ba;
        }

        for (let d = 0; d < tiles.length; d += 1) {
          const tile = tiles[d];
          const dx = x - tile.cx;
          const dy = y - tile.cy;
          if (Math.abs(dx) > tileHalf + 4 * s || Math.abs(dy) > tileHalf + 4 * s) continue;

          const tileSdf = roundedRectSdf(
            x,
            y,
            tile.cx - tileHalf,
            tile.cy - tileHalf,
            tile.cx + tileHalf,
            tile.cy + tileHalf,
            tileR
          );

          // Rotated espresso bean geometry at tile center
          const rx = dx * beanCos + dy * beanSin;
          const ry = -dx * beanSin + dy * beanCos;
          const bx = rx / (tileHalf * 0.42);
          const by = ry / (tileHalf * 0.58);
          const beanDist = Math.hypot(bx, by);
          const beanCov = clamp01((1.0 - beanDist) * (tileHalf * 0.45));
          const creaseDist = Math.abs(bx - 0.14 * Math.sin(by * Math.PI));
          const creaseCov = beanCov > 0 ? clamp01((0.15 - creaseDist) * 5.0) : 0;

          if (tile.filled) {
            if (tileSdf >= -0.5 * s && tileSdf < 3.2 * s) {
              const halo = clamp01(1 - tileSdf / (3.2 * s)) * 0.28;
              r = r * (1 - halo) + 223 * halo;
              g = g * (1 - halo) + 175 * halo;
              b = b * (1 - halo) + 113 * halo;
            }
            const cov = clamp01(0.6 - tileSdf);
            if (cov > 0) {
              const shine = clamp01((-dx - dy) / (tileHalf * 2.1) + 0.48);
              let fr = 200 + 46 * shine;
              let fg = 148 + 64 * shine;
              let fb = 76 + 70 * shine;

              const innerBorder = clamp01(1.0 * s - Math.abs(tileSdf + 2.1 * s));
              if (innerBorder > 0) {
                fr = fr * (1 - innerBorder * 0.55) + 0 * innerBorder * 0.55;
                fg = fg * (1 - innerBorder * 0.55) + 56 * innerBorder * 0.55;
                fb = fb * (1 - innerBorder * 0.55) + 41 * innerBorder * 0.55;
              }

              if (beanCov > 0) {
                const beanR = 38 * (1 - creaseCov) + 242 * creaseCov;
                const beanG = 21 * (1 - creaseCov) + 216 * creaseCov;
                const beanB = 13 * (1 - creaseCov) + 163 * creaseCov;
                fr = fr * (1 - beanCov) + beanR * beanCov;
                fg = fg * (1 - beanCov) + beanG * beanCov;
                fb = fb * (1 - beanCov) + beanB * beanCov;
              }

              r = r * (1 - cov) + fr * cov;
              g = g * (1 - cov) + fg * cov;
              b = b * (1 - cov) + fb * cov;
            }
          } else {
            const innerCov = clamp01(0.5 - tileSdf);
            if (innerCov > 0) {
              const stroke = clamp01(1.25 * s - Math.abs(tileSdf + 0.65 * s));
              let er = stroke * 223 + (1 - stroke) * 4;
              let eg = stroke * 175 + (1 - stroke) * 28;
              let eb = stroke * 113 + (1 - stroke) * 20;
              if (beanCov > 0) {
                const ghost = beanCov * 0.24;
                er = er * (1 - ghost) + 223 * ghost;
                eg = eg * (1 - ghost) + 175 * ghost;
                eb = eb * (1 - ghost) + 113 * ghost;
              }
              const alpha = innerCov * (0.48 + 0.16 * stroke);
              r = r * (1 - alpha) + er * alpha;
              g = g * (1 - alpha) + eg * alpha;
              b = b * (1 - alpha) + eb * alpha;
            }
          }
        }
      }

      // Warm linen tactile grain texture
      const grain = (((x * 37 + y * 17) & 7) - 3.5) * 0.85;
      const idx = (y * width + x) * 4;
      rgba[idx] = Math.max(0, Math.min(255, Math.round(r + grain * 0.65)));
      rgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g + grain)));
      rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b + grain * 0.7)));
      rgba[idx + 3] = 255;
    }
  }
  return encodeRgbaPng(width, height, rgba);
}

let cachedEmailSilkTile = null;
export function renderEmailSilkPatternPng() {
  if (cachedEmailSilkTile) return cachedEmailSilkTile;
  const w = 64;
  const h = 64;
  const rgba = Buffer.allocUnsafe(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const diag1 = (x + y) % 16 === 0;
      const diag2 = (x - y + w) % 16 === 0;
      const dot = x % 32 === 16 && y % 32 === 16;
      const grain = (((x * 73 + y * 41) & 7) - 3.5) * 0.9;
      let r = 0 + grain * 0.4;
      let g = 58 + grain;
      let b = 43 + grain * 0.75;
      if (diag1 || diag2) {
        r += 5;
        g += 8;
        b += 6;
      }
      if (dot) {
        r = 128;
        g = 112;
        b = 76;
      }
      const idx = (y * w + x) * 4;
      rgba[idx] = Math.max(0, Math.min(255, Math.round(r)));
      rgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      rgba[idx + 3] = 255;
    }
  }
  cachedEmailSilkTile = encodeRgbaPng(w, h, rgba);
  return cachedEmailSilkTile;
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
      `${PUBLIC_APP_URL}/images/brand/clickairouan-icon.png`,
      store?.iconUrl
    ),
    loadPassImageAsset(
      path.join('images', 'brand', 'clickairouan-logo-horizontal.png'),
      `${PUBLIC_APP_URL}/images/brand/clickairouan-logo-horizontal.png`,
      store?.logoUrl
    ),
  ]);

  const stampsReq = Number(cfg?.stampsRequired || 10);
  const strip1x = renderAppleWalletStripPng(member.stamps || 0, stampsReq, 375, 123);
  const strip2x = renderAppleWalletStripPng(member.stamps || 0, stampsReq, 750, 246);
  const strip3x = renderAppleWalletStripPng(member.stamps || 0, stampsReq, 1125, 369);

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: String(env.APPLE_PASS_TYPE_ID).trim(),
    teamIdentifier: String(env.APPLE_TEAM_ID).trim(),
    serialNumber: String(member.id),
    organizationName: store?.name || "Click'airouan",
    description: cfg?.cardTitle || "Carte Fidélité Click'airouan",
    foregroundColor: 'rgb(255, 255, 255)',
    backgroundColor: 'rgb(0, 56, 41)',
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
          key: 'reward',
          label: 'RÉCOMPENSE',
          value: cfg?.rewardTitle || 'Café Offert',
        },
      ],
      backFields: [
        {
          key: 'cardNumber',
          label: 'Numéro de carte',
          value: member.cardNumber || '4821',
        },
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
    maxDistance: Number(store?.proximityRadiusMeters || DEFAULT_STORE_EXTRAS.proximityRadiusMeters),
    locations: [
      {
        latitude: Number(store?.latitude || DEFAULT_STORE_EXTRAS.latitude),
        longitude: Number(store?.longitude || DEFAULT_STORE_EXTRAS.longitude),
        relevantText: `Vous passez près de ${store?.name || 'Click’airouan'} ! Carte fidélité (${member.stamps || 0}/${stampsReq} tampons).`,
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
      'strip.png': strip1x,
      'strip@2x.png': strip2x,
      'strip@3x.png': strip3x,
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

  const loadDbWithDailyReset = async () => {
    const db = normalizeDb(await loadDb());
    const resetInfo = applyDailyShiftReset(db);
    if (resetInfo.changed) {
      await saveDb(db);
    }
    return { db, resetInfo };
  };

  async function bulkDeleteFromCollection(res, collectionKey, rawIds) {
    const ids = Array.isArray(rawIds)
      ? new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))
      : new Set();
    const db = normalizeDb(await loadDb());
    const before = Array.isArray(db[collectionKey]) ? db[collectionKey].length : 0;
    db[collectionKey] = (db[collectionKey] || []).filter((entry) => !ids.has(String(entry.id)));
    const removedCount = before - db[collectionKey].length;
    if (removedCount > 0) {
      await saveDb(db);
    }
    return res.json({ ok: true, removedCount });
  }

  function findMemberIndexByScanCode(members, rawCode) {
    const code = String(rawCode || '').trim();
    if (!code) return -1;
    let parsedId = '';
    let parsedCard = code;
    if (code.toUpperCase().startsWith('CLICKAIROUAN:')) {
      const parts = code.split(':');
      parsedId = (parts[1] || '').trim();
      parsedCard = (parts[2] || '').trim();
    }
    const cleanDigits = parsedCard.replace(/\D/g, '');
    const lowerCode = code.toLowerCase();
    return members.findIndex((m) => {
      if (parsedId && m.id === parsedId) return true;
      if (m.id === code) return true;
      if (m.email && m.email.toLowerCase() === lowerCode) return true;
      const memberDigits = String(m.cardNumber || '').replace(/\D/g, '');
      return Boolean(cleanDigits.length >= 6 && memberDigits === cleanDigits);
    });
  }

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

  app.post('/api/categories/bulk-delete', async (req, res) =>
    bulkDeleteFromCollection(res, 'categories', req.body?.ids)
  );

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

  app.post('/api/items/bulk-delete', async (req, res) =>
    bulkDeleteFromCollection(res, 'items', req.body?.ids)
  );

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
    const { db } = await loadDbWithDailyReset();
    res.json(
      [...(db.orders || [])].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
  });

  app.get('/api/orders/:id', async (req, res) => {
    const { db } = await loadDbWithDailyReset();
    const found = (db.orders || []).find((o) => o.id === req.params.id);
    if (!found) return res.status(404).json({ error: 'Order not found' });
    res.json(found);
  });

  app.post('/api/orders', async (req, res) => {
    const { db } = await loadDbWithDailyReset();
    const maxOrderNum = db.orders.reduce((m, o) => Math.max(m, Number(o?.orderNumber) || 433), 433);
    const nextNum = maxOrderNum + 1;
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
    const { db } = await loadDbWithDailyReset();
    const idx = (db.orders || []).findIndex((o) => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });
    db.orders[idx] = { ...db.orders[idx], ...req.body };
    await saveDb(db);
    res.json(db.orders[idx]);
  });

  app.delete('/api/orders/:id', async (req, res) => {
    const db = normalizeDb(await loadDb());
    db.orders = (db.orders || []).filter((o) => o.id !== req.params.id);
    await saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/orders/bulk-delete', async (req, res) =>
    bulkDeleteFromCollection(res, 'orders', req.body?.ids)
  );

  // --- Waiter Calls ---
  const normalizeWaiterTable = (val) => {
    const clean = String(val || '04').trim().toUpperCase();
    return /^\d+$/.test(clean) ? String(Number(clean)).padStart(2, '0') : clean;
  };

  app.get('/api/waiter-calls', async (_req, res) => {
    const { db } = await loadDbWithDailyReset();
    res.json(
      [...db.waiterCalls].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
  });

  app.get('/api/waiter-calls/table/:tableNumber', async (req, res) => {
    const { db } = await loadDbWithDailyReset();
    const targetTable = normalizeWaiterTable(req.params.tableNumber);
    const activeCall =
      [...db.waiterCalls]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .find((c) => c.status === 'pending' && normalizeWaiterTable(c.tableNumber) === targetTable) ||
      null;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.json({
      tableNumber: String(req.params.tableNumber || '').trim(),
      hasPending: Boolean(activeCall),
      activeCall,
    });
  });

  app.post('/api/waiter-calls', async (req, res) => {
    const { db } = await loadDbWithDailyReset();
    const rawTable = String(req.body.tableNumber || '04').trim();
    const normTable = normalizeWaiterTable(rawTable);
    const existingPending = db.waiterCalls.find(
      (c) => c.status === 'pending' && normalizeWaiterTable(c.tableNumber) === normTable
    );
    if (existingPending) {
      return res.status(409).json({
        error: 'Un appel est déjà en attente pour cette table.',
        code: 'WAITER_CALL_PENDING',
        activeCall: existingPending,
      });
    }

    const call = {
      id: `wc_${Date.now()}`,
      tableNumber: rawTable,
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
    const { db } = await loadDbWithDailyReset();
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

  app.post('/api/waiter-calls/bulk-delete', async (req, res) =>
    bulkDeleteFromCollection(res, 'waiterCalls', req.body?.ids)
  );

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
        subject: `Bienvenue chez Click’airouan — Carte #${member.cardNumber}`,
        text: `Bienvenue ${member.name} ! Votre carte ${member.cardNumber} est active avec ${member.points} points offerts.`,
        html: buildBrandedEmailHtml({
          memberName: member.name,
          cardNumber: member.cardNumber,
          stamps: member.stamps,
          stampsRequired: cfg.stampsRequired,
          points: member.points,
          title: 'Bienvenue au Club',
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
      templates: EMAIL_CAMPAIGN_TEMPLATES,
      geofence: {
        latitude: Number(db.store?.latitude || DEFAULT_STORE_EXTRAS.latitude),
        longitude: Number(db.store?.longitude || DEFAULT_STORE_EXTRAS.longitude),
        radiusMeters: Number(db.store?.proximityRadiusMeters || DEFAULT_STORE_EXTRAS.proximityRadiusMeters),
      },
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

  async function applyLoyaltyStampAndSave(db, idx, opts = {}) {
    const member = { ...db.loyaltyMembers[idx] };
    normalizeWeeklyCheckIns(member);
    const stampsReq = Number(db.loyaltyConfig.stampsRequired || 10);
    const addStamps = Number(opts.addStamps ?? 1);
    const addPoints = Number(opts.addPoints ?? 20);
    const redeemFreeReward = Boolean(opts.redeemFreeReward);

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
          String(opts.reason || '').trim() ||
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
        subject: `Carte complète : ${db.loyaltyConfig.rewardTitle}`,
        text: `Félicitations ${member.name} ! Vous avez débloqué : ${db.loyaltyConfig.rewardTitle}. Présentez votre code QR au comptoir.`,
        html: buildBrandedEmailHtml({
          memberName: member.name,
          cardNumber: member.cardNumber,
          stamps: member.stamps,
          stampsRequired: stampsReq,
          points: member.points,
          title: 'Boisson Offerte Débloquée',
          body: `Votre fidélité est récompensée : vous venez de débloquer <strong>${db.loyaltyConfig.rewardTitle}</strong>. Présentez votre QR code Click’airouan au comptoir lors de votre prochaine visite.`,
        }),
      }).catch(() => {});
    }

    return { member: sanitizeMember(member), loyaltyConfig: db.loyaltyConfig, unlockedReward };
  }

  app.post('/api/loyalty/stamp', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const idx = db.loyaltyMembers.findIndex((m) => m.id === req.body.memberId);
    if (idx === -1) return res.status(404).json({ error: 'Member not found' });
    const result = await applyLoyaltyStampAndSave(db, idx, req.body || {});
    res.json(result);
  });

  app.post('/api/loyalty/scan', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const code = String(req.body?.code || req.body?.memberId || '').trim();
    if (!code) {
      return res.status(400).json({ error: 'Code QR ou numéro de carte requis.' });
    }
    const idx = findMemberIndexByScanCode(db.loyaltyMembers, code);
    if (idx === -1) {
      return res.status(404).json({ error: 'Carte fidélité introuvable pour ce code.' });
    }
    const action = String(req.body?.action || 'lookup');
    if (action === 'lookup') {
      return res.json({
        member: sanitizeMember(db.loyaltyMembers[idx]),
        loyaltyConfig: db.loyaltyConfig,
        unlockedReward: false,
      });
    }
    const result = await applyLoyaltyStampAndSave(db, idx, {
      addStamps: req.body?.addStamps,
      addPoints: req.body?.addPoints,
      redeemFreeReward: action === 'redeem' || Boolean(req.body?.redeemFreeReward),
      reason: req.body?.reason,
    });
    res.json(result);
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

  // Automated Multi-Template Email Marketing & Push Retention Flow (Cron + Admin + Geofence)
  const executeRetentionFlows = async ({ force = false, templateKey = 'auto', memberId = null } = {}) => {
    const db = normalizeDb(await loadDb());
    const cfg = db.loyaltyConfig;
    const stampsReq = Number(cfg.stampsRequired || 10);
    const clock = getKairouanClock();
    const now = Date.now();
    let processed = 0;
    let pushSent = 0;
    let emailsSent = 0;
    let notificationsCreated = 0;
    const dispatchedTemplates = [];

    for (let i = 0; i < db.loyaltyMembers.length; i += 1) {
      const m = { ...db.loyaltyMembers[i] };
      if (memberId && m.id !== memberId) continue;
      if (m.notificationsEnabled === false) continue;

      const lastCampaignMs = m.lastAutoCampaignAt ? new Date(m.lastAutoCampaignAt).getTime() : 0;
      const daysSinceAuto = lastCampaignMs ? (now - lastCampaignMs) / 86400000 : 999;
      if (!force && daysSinceAuto < 3) continue;

      const chosenKey =
        templateKey && templateKey !== 'auto'
          ? String(templateKey)
          : pickAutoTemplateKey(m, cfg, clock);
      const composed = composeCampaignMessage(chosenKey, m, cfg, db.store, clock, db.items);

      processed += 1;
      dispatchedTemplates.push(chosenKey);
      m.lastAutoCampaignAt = new Date().toISOString();
      m.lastTemplateKey = chosenKey;
      db.loyaltyMembers[i] = m;

      db.loyaltyNotifications.unshift({
        id: `notif_auto_${Date.now()}_${i}`,
        memberId: m.id,
        type: composed.flowType,
        title: composed.title,
        message: composed.body.replace(/<[^>]+>/g, ''),
        read: false,
        createdAt: new Date().toISOString(),
      });
      notificationsCreated += 1;

      const plainBody = composed.body.replace(/<[^>]+>/g, '');
      const subs = db.pushSubscriptions
        .filter((s) => s.target === m.id)
        .map((s) => s.subscription);
      if (subs.length > 0) {
        pushSent += await sendWebPushBatch(subs, {
          title: composed.title,
          body: plainBody,
          url: '/',
        });
      }

      if (m.email) {
        const er = await sendMarketingEmail({
          to: m.email,
          subject: composed.subject,
          text: plainBody,
          html: buildBrandedEmailHtml({
            memberName: m.name,
            cardNumber: m.cardNumber,
            stamps: m.stamps,
            stampsRequired: stampsReq,
            points: m.points,
            title: composed.title,
            body: composed.body,
            badgeTag: composed.badgeTag,
            ctaLabel: composed.ctaLabel,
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
      dispatchedTemplates: Array.from(new Set(dispatchedTemplates)),
      emailStatus: getEmailProviderInfo(),
      segments: computeMemberSegments(db.loyaltyMembers, db.loyaltyConfig),
    };
  };

  app.get('/api/cron/daily-reset', async (_req, res) => {
    const { resetInfo } = await loadDbWithDailyReset();
    res.json({ ok: true, ...resetInfo });
  });

  app.get('/api/cron/retention', async (req, res) => {
    await loadDbWithDailyReset();
    const templateKey = req.query?.template ? String(req.query.template) : 'auto';
    const force = req.query?.force === '1' || req.query?.force === 'true';
    const summary = await executeRetentionFlows({ force, templateKey });
    res.json(summary);
  });

  app.post('/api/loyalty/campaigns/run', async (req, res) => {
    const force = Boolean(req.body?.force ?? true);
    const templateKey = req.body?.templateKey ? String(req.body.templateKey) : 'auto';
    const memberId = req.body?.memberId ? String(req.body.memberId) : null;
    const summary = await executeRetentionFlows({ force, templateKey, memberId });
    res.json(summary);
  });

  // Automatic Geofence / Proximity Email + Web Push Trigger when approaching Click'airouan
  app.post('/api/loyalty/proximity', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const memberId = String(req.body?.memberId || '').trim();
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const forceTest = Boolean(req.body?.forceTest);

    if (!memberId) {
      return res.status(400).json({ ok: false, error: 'memberId requis.' });
    }
    const idx = db.loyaltyMembers.findIndex((m) => m.id === memberId);
    if (idx === -1) {
      return res.status(404).json({ ok: false, error: 'Membre introuvable.' });
    }

    const member = { ...db.loyaltyMembers[idx] };
    if (member.notificationsEnabled === false) {
      return res.json({ ok: true, triggered: false, reason: 'notifications_disabled' });
    }

    const storeLat = Number(db.store?.latitude || DEFAULT_STORE_EXTRAS.latitude);
    const storeLng = Number(db.store?.longitude || DEFAULT_STORE_EXTRAS.longitude);
    const radiusMeters = Math.max(
      50,
      Number(db.store?.proximityRadiusMeters || DEFAULT_STORE_EXTRAS.proximityRadiusMeters)
    );

    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    if (!forceTest && !hasCoords) {
      return res.status(400).json({ ok: false, error: 'Coordonnées GPS lat/lng requises.' });
    }

    const distanceMeters = hasCoords
      ? Math.round(haversineMeters(lat, lng, storeLat, storeLng))
      : 0;

    if (!forceTest && distanceMeters > radiusMeters) {
      return res.json({
        ok: true,
        triggered: false,
        reason: 'outside_radius',
        distanceMeters,
        radiusMeters,
      });
    }

    const lastProxMs = member.lastProximityAt ? new Date(member.lastProximityAt).getTime() : 0;
    const hoursSinceProx = lastProxMs ? (Date.now() - lastProxMs) / 3600000 : 999;
    if (!forceTest && hoursSinceProx < 20) {
      return res.json({
        ok: true,
        triggered: false,
        reason: 'cooldown',
        distanceMeters,
        radiusMeters,
      });
    }

    const cfg = db.loyaltyConfig;
    const stampsReq = Number(cfg.stampsRequired || 10);
    const composed = composeCampaignMessage(
      'geofence_nearby',
      member,
      cfg,
      db.store,
      getKairouanClock(),
      db.items
    );
    const plainBody = composed.body.replace(/<[^>]+>/g, '');

    member.lastProximityAt = new Date().toISOString();
    member.lastTemplateKey = 'geofence_nearby';
    db.loyaltyMembers[idx] = member;

    db.loyaltyNotifications.unshift({
      id: `notif_prox_${Date.now()}`,
      memberId: member.id,
      type: 'offer',
      title: composed.title,
      message: plainBody,
      read: false,
      createdAt: new Date().toISOString(),
    });
    db.loyaltyNotifications = db.loyaltyNotifications.slice(0, 200);
    await saveDb(db);

    const subs = (db.pushSubscriptions || [])
      .filter((s) => s.target === member.id)
      .map((s) => s.subscription);
    const pushSent =
      subs.length > 0
        ? await sendWebPushBatch(subs, { title: composed.title, body: plainBody, url: '/' })
        : 0;

    let emailSent = false;
    let emailReason = 'no_email';
    if (member.email) {
      const er = await sendMarketingEmail({
        to: member.email,
        subject: composed.subject,
        text: plainBody,
        html: buildBrandedEmailHtml({
          memberName: member.name,
          cardNumber: member.cardNumber,
          stamps: member.stamps,
          stampsRequired: stampsReq,
          points: member.points,
          title: composed.title,
          body: composed.body,
          badgeTag: composed.badgeTag,
          ctaLabel: composed.ctaLabel,
        }),
      });
      emailSent = Boolean(er.sent);
      emailReason = er.reason || (emailSent ? 'ok' : 'failed');
    }

    res.json({
      ok: true,
      triggered: true,
      distanceMeters,
      radiusMeters,
      pushSent,
      emailSent,
      emailReason,
      templateKey: 'geofence_nearby',
      title: composed.title,
      message: plainBody,
    });
  });

  app.get('/api/brand/email-pattern.png', (_req, res) => {
    const png = renderEmailSilkPatternPng();
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(200).send(png);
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
        title: "Test E-mail Click'airouan",
        body: 'Votre passerelle E-mail fonctionne en production et est prête pour vos campagnes clients.',
      });
      const out = await sendMarketingEmail({
        to: testEmail,
        subject: `Test E-mail Click'airouan (${emailProvider.provider.toUpperCase()})`,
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

  let cachedGoogleHeroPng = null;
  app.get('/api/wallet/google/hero.png', (_req, res) => {
    if (!cachedGoogleHeroPng) {
      cachedGoogleHeroPng = renderAppleWalletStripPng(3, 10, 1032, 336, { mode: 'hero' });
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(cachedGoogleHeroPng);
  });

  app.get('/api/wallet/google/hero/:memberId.png', async (req, res) => {
    const db = normalizeDb(await loadDb());
    const member = db.loyaltyMembers.find((m) => m.id === req.params.memberId);
    const stampsReq = Number(db.loyaltyConfig?.stampsRequired || 10);
    const stamps = member ? Number(member.stamps || 0) : 0;
    const pngBuf = renderAppleWalletStripPng(stamps, stampsReq, 1032, 336, { mode: 'hero' });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    res.send(pngBuf);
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


