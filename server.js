
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { neon } from '@neondatabase/serverless';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { firebaseConfig } from './public/firebase-config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');
// Render: укажи DATA_DIR=/var/data и подключи Persistent Disk с mount path /var/data.
// Локально оставляем data.json рядом с сервером для совместимости со старой базой.
const DATA_DIR = process.env.DATA_DIR || __dirname;
fs.mkdirSync(DATA_DIR, { recursive: true });
const DATA_FILE = path.join(DATA_DIR, 'data.json');
// Neon PostgreSQL хранит постоянную копию данных отдельно от файлов Render.
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
const FILE_BUCKET = process.env.S3_BUCKET || 'screen-call-uploads';
const s3 = process.env.S3_ENDPOINT && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY ? new S3Client({ region: process.env.S3_REGION || 'eu-central-1', endpoint: process.env.S3_ENDPOINT, forcePathStyle: true, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } }) : null;
const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024;
const LEGACY_DATA_FILE = path.join(__dirname, 'data.json');

const moderation = new Map();
const reports = new Map();
const adminAudit = [];
let firebaseAdminAuth = null;
let firebaseAdminMessaging = null;
const pushTokens = new Map();
try {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    const serviceAccount = JSON.parse(serviceAccountJson);
    const firebaseApp = getApps().length ? getApps()[0] : initializeApp({ credential: cert(serviceAccount) });
    firebaseAdminAuth = getAuth(firebaseApp);
    firebaseAdminMessaging = getMessaging(firebaseApp);
    console.log('  Firebase Admin подключён');
  } else {
    console.warn('  FIREBASE_SERVICE_ACCOUNT_JSON не задан — список Firebase-аккаунтов недоступен');
  }
} catch (error) {
  console.error('  Firebase Admin не настроен:', error.message);
}

const app = express();
const server = http.createServer(app);
app.use(express.json({ limit: '32kb' }));

const io = new Server(server, {
  maxHttpBufferSize: 1e6,
  pingInterval: 20000,
  pingTimeout: 60000,
});

app.use(express.static(PUBLIC, {
  setHeaders(res, file) {
    if (file.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store');
    } else if (file.endsWith('.js') || file.endsWith('.css')) {
      // После обновления сайта браузер проверяет свежие версии скриптов и стилей.
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  },
}));

// Явный маршрут: Express static не ищет admin.html по адресу /admin.
app.get('/admin', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC, 'admin.html'));
});


function requireAdmin(req, res, next) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Basic\s+(.+)$/i);
  if (!match) return res.status(401).set('WWW-Authenticate', 'Basic realm="Screen Call Admin", charset="UTF-8"').json({ error: 'Нужен логин и пароль.' });
  let decoded = '';
  try { decoded = Buffer.from(match[1], 'base64').toString('utf8'); } catch {}
  const split = decoded.indexOf(':');
  const username = split >= 0 ? decoded.slice(0, split) : '';
  const password = split >= 0 ? decoded.slice(split + 1) : '';
  const role = username === 'admin' ? 'admin' : username === 'junior' ? 'junior' : '';
  const expected = role === 'admin' ? (process.env.ADMIN_DASHBOARD_PASSWORD || '') : role === 'junior' ? (process.env.JUNIOR_ADMIN_PASSWORD || '') : '';
  if (!expected) return res.status(503).json({ error: role === 'junior' ? 'Младший администратор не настроен: добавь JUNIOR_ADMIN_PASSWORD в Render Environment.' : 'Панель не настроена: проверь пароли в Render Environment.' });
  const a = Buffer.from(password), b = Buffer.from(expected);
  const validPassword = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!role || !validPassword) return res.status(401).set('WWW-Authenticate', 'Basic realm="Screen Call Admin", charset="UTF-8"').json({ error: 'Неверный логин или пароль.' });
  req.adminRole = role;
  next();
}

app.get('/admin/api/overview', requireAdmin, async (_req, res) => {
  const users = [...registry.entries()].filter(([, user]) => !!user.ownerUid).map(([nickname, user]) => ({
    nickname,
    online: !!user.socketId,
    lastSeen: user.lastSeen || null,
    friends: [...user.friends].sort((a, b) => a.localeCompare(b, 'ru')).map(name => ({
      nickname: name,
      online: !!registry.get(name)?.socketId
    })),
    groups: [...groups.values()].filter(group => group.members.includes(nickname)).map(group => group.name),
    inCall: !!(user.socketId && io.sockets.sockets.get(user.socketId)?.data.room),
    inGroupVoice: !!(user.socketId && io.sockets.sockets.get(user.socketId)?.data.groupVoice)
  })).sort((a, b) => Number(b.online) - Number(a.online) || a.nickname.localeCompare(b.nickname, 'ru'));
  let registeredAccounts = users.length;
  if (firebaseAdminAuth) {
    try {
      registeredAccounts = 0;
      let token;
      do {
        const page = await firebaseAdminAuth.listUsers(1000, token);
        registeredAccounts += page.users.length;
        token = page.pageToken;
      } while (token && registeredAccounts < 20000);
    } catch { registeredAccounts = users.length; }
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    generatedAt: Date.now(),
    role: _req.adminRole,
    users,
    stats: {
      registeredAccounts,
      totalUsers: users.length,
      onlineUsers: users.filter(user => user.online).length,
      activeCalls: rooms.size,
      pendingCalls: pendingCalls.size,
      groups: groups.size,
      activeGroupVoiceRooms: groupVoiceRooms.size
    }
  });
});

let cachedGitHubRuns = [];
let cachedGitHubRunsAt = 0;

app.get('/admin/api/build-status', requireAdmin, async (_req, res) => {
  const token = process.env.GITHUB_ACTIONS_TOKEN || process.env.GITHUB_TOKEN || '';
  // Cache the result for 30 seconds to avoid exhausting GitHub's unauthenticated API quota.
  if (cachedGitHubRuns.length && Date.now() - cachedGitHubRunsAt < 30000) {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ runs: cachedGitHubRuns, cached: true, updatedAt: cachedGitHubRunsAt });
  }
  try {
    const headers = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Screen-Call-Admin'
    };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch('https://api.github.com/repos/kvod1897-bot/screen-call/actions/runs?per_page=5', {
      headers,
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) {
      const rateLimited = response.status === 403 || response.status === 429;
      const warning = rateLimited
        ? (token ? 'GitHub ограничил запросы даже с токеном. Проверь GITHUB_ACTIONS_TOKEN и право Actions: Read.' : 'GitHub ограничил запросы без авторизации. Добавь GITHUB_ACTIONS_TOKEN в Render Environment (право Actions: Read).')
        : 'GitHub вернул HTTP ' + response.status + '.';
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ runs: cachedGitHubRuns, warning, updatedAt: cachedGitHubRunsAt || null, actionsUrl: 'https://github.com/kvod1897-bot/screen-call/actions' });
    }
    const data = await response.json();
    cachedGitHubRuns = (data.workflow_runs || []).map(run => ({
      name: run.name,
      status: run.status,
      conclusion: run.conclusion,
      branch: run.head_branch,
      commit: run.head_sha?.slice(0, 7),
      title: run.display_title,
      updatedAt: run.updated_at,
      url: run.html_url
    }));
    cachedGitHubRunsAt = Date.now();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ runs: cachedGitHubRuns, cached: false, updatedAt: cachedGitHubRunsAt });
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ runs: cachedGitHubRuns, warning: 'Не удалось связаться с GitHub: ' + error.message, updatedAt: cachedGitHubRunsAt || null, actionsUrl: 'https://github.com/kvod1897-bot/screen-call/actions' });
  }
});

app.get('/admin/api/firebase-users', requireAdmin, async (_req, res) => {
  if (_req.adminRole !== 'admin') return res.status(403).json({ error: 'Список всех аккаунтов доступен только главному администратору.' });
  try {
    if (!firebaseAdminAuth) return res.status(503).json({ error: 'Firebase Admin не подключён. Добавь FIREBASE_SERVICE_ACCOUNT_JSON в Render Environment.' });
    const users = [];
    let pageToken;
    do {
      const page = await firebaseAdminAuth.listUsers(1000, pageToken);
      for (const user of page.users) users.push({ uid: user.uid, email: user.email || '', emailVerified: !!user.emailVerified, disabled: !!user.disabled, createdAt: user.metadata.creationTime || null, lastSignInAt: user.metadata.lastSignInTime || null });
      pageToken = page.pageToken;
    } while (pageToken && users.length < 20000);
    const nickByUid = new Map([...registry.entries()].filter(([, u]) => u.ownerUid).map(([nickname, u]) => [u.ownerUid, nickname]));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ users: users.map(user => ({ ...user, nickname: nickByUid.get(user.uid) || '', moderation: moderation.get(user.uid) || null, strikes: Number(moderation.get(user.uid)?.strikes || 0) })), truncated: !!pageToken });
  } catch (error) { res.status(502).json({ error: 'Не удалось получить аккаунты Firebase: ' + error.message }); }
});

app.get('/admin/api/reports', requireAdmin, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ reports: [...reports.values()].map(report => ({ ...report, strikes: Number(moderation.get(report.targetUid)?.strikes || 0) })).sort((a, b) => b.createdAt - a.createdAt), role: _req.adminRole });
});

function recordAdminChatAccess(req, kind, details) {
  adminAudit.push({ at: Date.now(), role: req.adminRole, kind, details: String(details || '').slice(0, 160) });
  if (adminAudit.length > 500) adminAudit.splice(0, adminAudit.length - 500);
  save();
}

// Полный каталог личных переписок доступен только главному администратору.
app.get('/admin/api/chats', requireAdmin, (req, res) => {
  if (req.adminRole !== 'admin') return res.status(403).json({ error: 'Каталог личных переписок доступен только главному администратору. Младший администратор видит только чаты по жалобам.' });
  const chats = [];
  for (const [key, messages] of conversations) {
    const [a, b] = key.split('::');
    if (!a || !b || !Array.isArray(messages) || !messages.length) continue;
    const last = messages[messages.length - 1];
    chats.push({ key, participants: [a, b], count: messages.length, lastAt: last?.at || null, preview: String(last?.text || '').slice(0, 120) });
  }
  chats.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  res.setHeader('Cache-Control', 'no-store');
  res.json({ chats });
});

// Младший администратор может открыть только переписку участников конкретной жалобы.
app.get('/admin/api/report-chat/:reportId', requireAdmin, (req, res) => {
  const report = reports.get(String(req.params.reportId || ''));
  if (!report) return res.status(404).json({ error: 'Жалоба не найдена.' });
  const key = chatKey(report.reporterNickname, report.targetNickname);
  const messages = conversations.get(key) || [];
  recordAdminChatAccess(req, 'report-chat', req.params.reportId);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ participants: [report.reporterNickname, report.targetNickname], messages: messages.slice(-MAX_MESSAGES_PER_CHAT) });
});

// Только главный администратор может открывать произвольный личный чат из каталога.
app.get('/admin/api/chat', requireAdmin, (req, res) => {
  if (req.adminRole !== 'admin') return res.status(403).json({ error: 'Нет доступа к произвольным перепискам.' });
  const a = cleanNick(req.query.a), b = cleanNick(req.query.b);
  if (!a || !b || a === b) return res.status(400).json({ error: 'Некорректные участники чата.' });
  const messages = conversations.get(chatKey(a, b)) || [];
  recordAdminChatAccess(req, 'direct-chat', a + ' / ' + b);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ participants: [a, b], messages: messages.slice(-MAX_MESSAGES_PER_CHAT) });
});

app.get('/admin/api/audit', requireAdmin, (req, res) => {
  if (req.adminRole !== 'admin') return res.status(403).json({ error: 'Журнал доступен только главному администратору.' });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ entries: adminAudit.slice(-100).reverse() });
});

app.post('/admin/api/moderation', requireAdmin, (req, res) => {
  const uid = String(req.body?.uid || '').trim();
  const action = String(req.body?.action || '').trim();
  const reason = String(req.body?.reason || '').trim().slice(0, 500);
  const hours = Number(req.body?.hours);
  const reportId = String(req.body?.reportId || '').trim();
  if (!uid || uid.length > 128) return res.status(400).json({ error: 'Некорректный UID.' });
  if (!['ban', 'mute', 'unban', 'unmute', 'dismiss', 'confirm-report', 'review-report'].includes(action)) return res.status(400).json({ error: 'Неизвестное действие.' });
  if (req.adminRole === 'junior' && !['dismiss', 'review-report'].includes(action)) return res.status(403).json({ error: 'Младший администратор может только рассмотреть жалобу и передать её главному администратору.' });
  if (['ban', 'mute'].includes(action) && (!Number.isFinite(hours) || hours < 0 || hours > 8760)) return res.status(400).json({ error: 'Срок должен быть от 0 до 8760 часов.' });

  if (action === 'confirm-report') {
    const report = reports.get(reportId);
    if (req.adminRole !== 'admin') return res.status(403).json({ error: 'Только главный администратор может подтверждать нарушение и выдавать наказание.' });
    if (!report || !['pending','needs_admin'].includes(report.status) || report.targetUid !== uid) return res.status(409).json({ error: 'Эта жалоба уже рассмотрена или не найдена.' });
    const current = moderation.get(uid) || {};
    current.strikes = Math.max(0, Number(current.strikes) || 0) + 1;
    const strike = current.strikes;
    const now = Date.now();
    let message;
    if (strike === 1) {
      message = 'Предупреждение: на твой аккаунт поступила подтверждённая жалоба. Пожалуйста, больше не нарушай правила.';
      current.warning = { strikes: strike, message, createdAt: now, reason: report.reason };
    } else if (strike === 2) {
      message = 'Последнее предупреждение: это уже вторая подтверждённая жалоба. Следующая жалоба приведёт к бану аккаунта.';
      current.warning = { strikes: strike, message, createdAt: now, reason: report.reason };
    } else {
      const banHours = strike === 3 ? 24 : strike === 4 ? 72 : strike === 5 ? 168 : strike === 6 ? 720 : 0;
      const durationText = banHours === 0 ? 'навсегда' : banHours + ' ч.';
      message = 'Аккаунт заблокирован за ' + strike + '-ю подтверждённую жалобу на ' + durationText + '. Причина: ' + report.reason;
      current.ban = { reason: 'Подтверждённая жалоба №' + strike + ': ' + report.reason, until: banHours === 0 ? null : now + banHours * 3600000, by: 'report-escalation', createdAt: now, strike };
      current.warning = { strikes: strike, message, createdAt: now, reason: report.reason };
      for (const sock of io.sockets.sockets.values()) if (sock.data.firebaseUid === uid) {
        sock.emit('moderation-kick', { reason: current.ban.reason, until: current.ban.until });
        sock.disconnect(true);
      }
    }
    moderation.set(uid, current);
    report.status = 'actioned';
    report.moderationResult = { strikes: strike, message, ban: current.ban || null, createdAt: now };
    if (strike < 3) for (const sock of io.sockets.sockets.values()) if (sock.data.firebaseUid === uid) sock.emit('moderation-warning', { strikes: strike, message });
  } else if (action === 'ban' || action === 'mute') {
    const current = moderation.get(uid) || {};
    current[action] = { reason: reason || (action === 'ban' ? 'Нарушение правил' : 'Нарушение правил чата'), until: hours === 0 ? null : Date.now() + hours * 3600000, by: 'admin', createdAt: Date.now() };
    moderation.set(uid, current);
    if (action === 'ban') for (const sock of io.sockets.sockets.values()) if (sock.data.firebaseUid === uid) { sock.emit('moderation-kick', { reason: current.ban.reason, until: current.ban.until }); sock.disconnect(true); }
  } else if (action === 'unban' || action === 'unmute') {
    const current = moderation.get(uid);
    if (current) {
      delete current[action === 'unban' ? 'ban' : 'mute'];
      if (!current.ban && !current.mute && !current.strikes && !current.warning) moderation.delete(uid);
    }
  } else if (action === 'dismiss') {
    const report = reports.get(reportId);
    if (report && report.targetUid === uid && ['pending','needs_admin'].includes(report.status)) { report.status = 'dismissed'; report.reviewedBy = req.adminRole; report.reviewedAt = Date.now(); }
  } else if (action === 'review-report') {
    const report = reports.get(reportId);
    if (!report || report.targetUid !== uid || report.status !== 'pending') return res.status(409).json({ error: 'Жалоба уже рассмотрена или не найдена.' });
    report.status = 'needs_admin'; report.reviewedBy = 'junior'; report.reviewedAt = Date.now();
  }
  save();
  res.json({ ok: true, moderation: moderation.get(uid) || null });
});

app.get('/api/push/config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ vapidKey: process.env.FCM_WEB_VAPID_KEY || '' });
});


async function getFileUser(req) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1] || '';
  if (!bearer) return null;

  let uid = '';
  try {
    if (firebaseAdminAuth) {
      const decoded = await firebaseAdminAuth.verifyIdToken(bearer);
      uid = decoded.uid;
    } else if (FIREBASE_API_KEY) {
      // Firebase Admin не обязателен для проверки пользовательского ID-токена:
      // используем тот же Identity Toolkit, который уже применяется при входе Socket.IO.
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: bearer }),
          signal: AbortSignal.timeout(8000)
        }
      );
      if (!response.ok) return null;
      const data = await response.json();
      uid = String(data.users?.[0]?.localId || '');
    }
  } catch (error) {
    console.warn('Не удалось проверить токен загрузки:', error.message);
    return null;
  }

  if (!uid) return null;
  const entry = [...registry.entries()].find(([, user]) => user.ownerUid === uid);
  return entry ? { uid, nickname: entry[0] } : null;
}
function safeFileName(value) { return String(value || 'file').replace(/[\\\/\\0-\\x1f]/g, '_').trim().slice(0, 180) || 'file'; }
function makeFileKey(scope, nick, body) {
  const id = crypto.randomUUID(), name = safeFileName(body.name);
  if (scope === 'direct') { const pair = [nick, body.to].sort(); return 'direct/' + encodeURIComponent(pair[0]) + '/' + encodeURIComponent(pair[1]) + '/' + id + '-' + name; }
  if (scope === 'group') return 'groups/' + body.groupId + '/' + body.channelId + '/' + id + '-' + name;
  if (scope === 'group-avatar') return 'avatars/groups/' + body.groupId + '/' + id + '-' + name;
  if (scope === 'channel-avatar') return 'avatars/channels/' + body.groupId + '/' + body.channelId + '/' + id + '-' + name;
  return '';
}
app.post('/api/files/upload-url', async (req, res) => {
  try {
    if (!s3) return res.status(503).json({ error: 'Хранилище не подключено. Добавь переменные S3_* в Render.' });
    const user = await getFileUser(req);
    if (!user) return res.status(401).json({ error: 'Нужно войти в аккаунт.' });
    const body = req.body || {}, scope = String(body.scope || ''), size = Number(body.size);
    if (!Number.isSafeInteger(size) || size < 1 || size > MAX_UPLOAD_BYTES) return res.status(413).json({ error: 'Максимальный размер файла — 1 ГБ.' });
    const contentType = String(body.contentType || 'application/octet-stream').slice(0, 160);
    let allowed = false;
    if (scope === 'direct') {
      body.to = cleanNick(body.to);
      allowed = !!body.to && body.to !== user.nickname && registry.get(user.nickname)?.friends.has(body.to) && registry.get(body.to)?.friends.has(user.nickname);
    } else if (['group','group-avatar','channel-avatar'].includes(scope)) {
      const group = groups.get(String(body.groupId || ''));
      const channel = group?.channels.find(ch => ch.id === String(body.channelId || ''));
      allowed = !!group && group.members.includes(user.nickname);
      if (scope === 'group-avatar' || scope === 'channel-avatar') allowed = allowed && group.owner === user.nickname;
      if (scope === 'group') allowed = allowed && !!channel && channel.type === 'text';
    }
    if (!allowed) return res.status(403).json({ error: 'Нет доступа к этому чату, группе или каналу.' });
    const key = makeFileKey(scope, user.nickname, body);
    if (!key) return res.status(400).json({ error: 'Неизвестный тип загрузки.' });
    const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: FILE_BUCKET, Key: key, ContentType: contentType, ContentLength: size }), { expiresIn: 900 });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ url, key, headers: { 'Content-Type': contentType }, maxBytes: MAX_UPLOAD_BYTES });
  } catch (error) { console.error('Ошибка подготовки загрузки:', error.message); res.status(500).json({ error: 'Не удалось подготовить загрузку файла.' }); }
});
app.get('/api/files/url', async (req, res) => {
  try {
    if (!s3) return res.status(503).json({ error: 'Хранилище не подключено.' });
    const user = await getFileUser(req);
    if (!user) return res.status(401).json({ error: 'Нужно войти в аккаунт.' });
    const key = String(req.query.key || ''), parts = key.split('/');
    let allowed = false;
    if (parts[0] === 'direct' && parts.length >= 4) {
      const a = decodeURIComponent(parts[1]), b = decodeURIComponent(parts[2]), peer = a === user.nickname ? b : a;
      allowed = [a,b].includes(user.nickname) && !!registry.get(user.nickname)?.friends.has(peer) && !!registry.get(peer)?.friends.has(user.nickname);
    } else if (parts[0] === 'groups' && parts.length >= 4) allowed = !!groups.get(parts[1])?.members.includes(user.nickname);
    else if (parts[0] === 'avatars' && parts[1] === 'groups') allowed = !!groups.get(parts[2])?.members.includes(user.nickname);
    else if (parts[0] === 'avatars' && parts[1] === 'channels') allowed = !!groups.get(parts[2])?.members.includes(user.nickname);
    if (!allowed) return res.status(403).json({ error: 'Нет доступа к этому файлу.' });
    const head = await s3.send(new HeadObjectCommand({ Bucket: FILE_BUCKET, Key: key }));
    const type = String(head.ContentType || 'application/octet-stream');
    const inline = /^image\/(png|jpeg|gif|webp|avif)$/i.test(type) && req.query.download !== '1';
    const fileName = parts[parts.length - 1].replace(/^[0-9a-f-]+-/, '');
    const disposition = (inline ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(fileName);
    const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: FILE_BUCKET, Key: key, ResponseContentDisposition: disposition }), { expiresIn: 3600 });
    res.setHeader('Cache-Control', 'no-store'); res.json({ url, contentType: type, size: head.ContentLength || 0 });
  } catch (error) { if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NotFound') return res.status(404).json({ error: 'Файл не найден.' }); console.error('Ошибка ссылки на файл:', error.message); res.status(500).json({ error: 'Не удалось открыть файл.' }); }
});

async function verifyFirebaseBearer(req) {
  const bearer = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1] || '';
  if (!bearer) return null;
  try {
    if (firebaseAdminAuth) {
      const decoded = await firebaseAdminAuth.verifyIdToken(bearer);
      return decoded.uid || null;
    }
    if (!FIREBASE_API_KEY) return null;
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: bearer }),
        signal: AbortSignal.timeout(8000)
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data.users?.[0]?.localId || null;
  } catch (error) {
    console.warn('Firebase token verification failed:', error.message);
    return null;
  }
}

app.post('/api/push/register', async (req, res) => {
  const uid = await verifyFirebaseBearer(req);
  if (!uid) return res.status(401).json({ error: 'Не удалось подтвердить вход. Перезайди в аккаунт и попробуй снова.' });
  const deviceToken = String(req.body?.token || '').trim();
  const platform = String(req.body?.platform || 'web').slice(0, 20);
  if (deviceToken.length < 20 || deviceToken.length > 4096) return res.status(400).json({ error: 'Firebase не выдал корректный push-токен.' });
  const list = (pushTokens.get(uid) || []).filter(item => item.token !== deviceToken);
  list.push({ token: deviceToken, platform, updatedAt: Date.now() });
  pushTokens.set(uid, list.slice(-10));
  save();
  res.json({ ok: true });
});

app.post('/api/push/unregister', async (req, res) => {
  const uid = await verifyFirebaseBearer(req);
  if (!uid) return res.status(401).json({ error: 'Не удалось подтвердить вход для отключения уведомлений.' });
  const deviceToken = String(req.body?.token || '');
  const list = (pushTokens.get(uid) || []).filter(item => item.token !== deviceToken);
  if (list.length) pushTokens.set(uid, list); else pushTokens.delete(uid);
  save();
  res.json({ ok: true });
});

app.get('/healthz', (_req, res) => res.send('ok'));

// Firebase ID-token validation. The API key is public; keep it in Render env for easy setup.
const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || firebaseConfig.apiKey || ''; // Web API key is public; use the same config as the client.

io.use(async (socket, next) => {
  try {
    const token = String(socket.handshake.auth?.token || '');
    if (!token || !FIREBASE_API_KEY) {
      return next(new Error('Требуется вход через Firebase'));
    }

    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!response.ok) return next(new Error('Сессия недействительна'));
    const data = await response.json();
    const account = data.users?.[0];

    if (!account?.localId || account.emailVerified !== true) {
      return next(new Error('Сначала подтверди почту'));
    }
    const ban = moderation.get(account.localId)?.ban;
    if (ban && (!ban.until || ban.until > Date.now())) return next(new Error('Аккаунт заблокирован' + (ban.until ? ' до ' + new Date(ban.until).toLocaleString('ru-RU') : ' навсегда') + '. Причина: ' + ban.reason));
    if (ban?.until && ban.until <= Date.now()) { delete moderation.get(account.localId).ban; if (!moderation.get(account.localId).mute) moderation.delete(account.localId); }
    socket.data.firebaseUid = account.localId;
    next();
  } catch (error) {
    console.error('Firebase token check failed:', error.message);
    next(new Error('Не удалось проверить вход'));
  }
});


/* ================= WebRTC / TURN ================= */

app.get('/ice-config', (_req, res) => {
  const username = process.env.TURN_USERNAME;
  const credential = process.env.TURN_CREDENTIAL;

  const iceServers = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun.relay.metered.ca:80',
      ],
    },
  ];

  if (username && credential) {
    iceServers.push(
      {
        urls: 'turn:global.relay.metered.ca:80',
        username,
        credential,
      },
      {
        urls: 'turn:global.relay.metered.ca:80?transport=tcp',
        username,
        credential,
      },
      {
        urls: 'turn:global.relay.metered.ca:443',
        username,
        credential,
      },
      {
        urls: 'turns:global.relay.metered.ca:443?transport=tcp',
        username,
        credential,
      },
    );
  } else {
    console.warn('TURN не настроен: проверь TURN_USERNAME и TURN_CREDENTIAL');
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json({ iceServers });
});

/* ================= состояние ================= */

const registry = new Map();
const pendingCalls = new Map();
const rooms = new Map();
const conversations = new Map();
const groups = new Map();
const groupVoiceRooms = new Map();
// Временное хранение звонков при коротком обрыве соединения.
const disconnectedSessions = new Map();
const RECONNECT_GRACE_MS = 30000;
const MAX_MESSAGES_PER_CHAT = 150;

function rejectIfMuted(socket) {
  const mute = moderation.get(socket.data.firebaseUid)?.mute;
  if (!mute) return false;
  if (mute.until && mute.until <= Date.now()) { delete moderation.get(socket.data.firebaseUid).mute; if (!moderation.get(socket.data.firebaseUid).ban) moderation.delete(socket.data.firebaseUid); return false; }
  socket.emit('toast', 'У тебя мут чата' + (mute.until ? ' до ' + new Date(mute.until).toLocaleString('ru-RU') : ' навсегда') + '. Причина: ' + mute.reason);
  return true;
}

async function sendPushToNickname(nickname, title, body, data = {}) {
  if (!firebaseAdminMessaging) return;
  const uid = registry.get(nickname)?.ownerUid;
  if (!uid) return;
  const devices = pushTokens.get(uid) || [];
  if (!devices.length) return;
  const tokens = devices.map(item => item.token);
  try {
    const result = await firebaseAdminMessaging.sendEachForMulticast({
      tokens,
      notification: { title: String(title).slice(0, 100), body: String(body).slice(0, 240) },
      data: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value)])),
      // FCM хранит уведомление, пока устройство офлайн, максимум 4 недели.
      android: {
        ttl: 28 * 24 * 60 * 60 * 1000,
        priority: 'high',
        notification: { channelId: 'messages', sound: 'default' }
      },
      webpush: {
        headers: {
          TTL: String(28 * 24 * 60 * 60),
          Urgency: 'high'
        },
        fcmOptions: { link: 'https://screen-call.onrender.com' }
      }
    });
    if (result.failureCount) {
      const invalid = new Set();
      result.responses.forEach((response, index) => {
        const code = response.error?.code || '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token')) invalid.add(tokens[index]);
      });
      if (invalid.size) {
        const remaining = devices.filter(item => !invalid.has(item.token));
        if (remaining.length) pushTokens.set(uid, remaining); else pushTokens.delete(uid);
        save();
      }
    }
  } catch (error) {
    console.warn('Push send failed:', error.message);
  }
}

function chatKey(a, b) {
  return [a, b].sort((x, y) => x.localeCompare(y)).join('::');
}

const MAX_NICK = 20;

const cleanNick = (s) =>
  String(s ?? '')
    .trim()
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .slice(0, MAX_NICK);

const ADVENT_REWARDS = [
  { id: 'winter_avatar_santa', type: 'avatar', value: '🎅', title: 'Санта', treeItem: { id:'tree_1', kind:'bauble', emoji:'🎅', color:'#e74b4b' } },
  { id: 'winter_bg_snow', type: 'background', value: 'winter_snow', title: 'Снежное сияние', treeItem: { id:'tree_2', kind:'bauble', emoji:'🔵', color:'#6ecbff' } },
  { id: 'winter_frame_ice', type: 'frame', value: 'winter_ice', title: 'Ледяная рамка', treeItem: { id:'tree_3', kind:'bauble', emoji:'🟡', color:'#ffd166' } },
  { id: 'winter_avatar_deer', type: 'avatar', value: '🦌', title: 'Северный олень', treeItem: { id:'tree_4', kind:'bauble', emoji:'🦌', color:'#b87946' } },
  { id: 'winter_bg_aurora', type: 'background', value: 'winter_aurora', title: 'Северное сияние', treeItem: { id:'tree_5', kind:'bauble', emoji:'🟢', color:'#56d69a' } },
  { id: 'winter_frame_snow', type: 'frame', value: 'winter_snow', title: 'Снежная рамка', treeItem: { id:'tree_6', kind:'bauble', emoji:'🟣', color:'#bd83ff' } },
  { id: 'winter_avatar_snowman', type: 'avatar', value: '☃️', title: 'Снеговик', treeItem: { id:'tree_7', kind:'bauble', emoji:'⚪', color:'#e9f4ff' } },
  { id: 'winter_bg_night', type: 'background', value: 'winter_night', title: 'Новогодняя ночь', treeItem: { id:'tree_8', kind:'bauble', emoji:'🟠', color:'#ff9f43' } },
  { id: 'winter_frame_crystal', type: 'frame', value: 'winter_crystal', title: 'Кристальная рамка', treeItem: { id:'tree_9', kind:'garland', emoji:'〰️', color:'#ffd166' } },
  { id: 'winter_avatar_tree', type: 'avatar', value: '🎄', title: 'Ёлочка', treeItem: { id:'tree_10', kind:'bauble', emoji:'🔴', color:'#ef5555' } },
  { id: 'winter_bg_gold', type: 'background', value: 'winter_gold', title: 'Золотой праздник', treeItem: { id:'tree_11', kind:'garland', emoji:'〰️', color:'#7be0bb' } },
  { id: 'winter_frame_candy', type: 'frame', value: 'winter_candy', title: 'Карамельная рамка', treeItem: { id:'tree_12', kind:'bauble', emoji:'🔵', color:'#68bfff' } },
  { id: 'winter_avatar_penguin', type: 'avatar', value: '🐧', title: 'Пингвин', treeItem: { id:'tree_13', kind:'bauble', emoji:'🟡', color:'#ffdb69' } },
  { id: 'winter_bg_frost', type: 'background', value: 'winter_frost', title: 'Морозный узор', treeItem: { id:'tree_14', kind:'garland', emoji:'〰️', color:'#e9f4ff' } },
  { id: 'winter_frame_crown', type: 'frame', value: 'winter_crown', title: 'Корона Нового года', treeItem: { id:'tree_15', kind:'bauble', emoji:'💜', color:'#bd83ff' } }
];
const ADVENT_START = '2026-12-27';
const ADVENT_END = '2027-01-10';
function adventTodayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const PROFILE_AVATARS = new Set(['🙂','😎','🐱','🐼','🦊','🐸','👾','🚀','🎮','🌙','⭐','🔥','🎅','🦌','☃️','🎄','🐧']);
const PROFILE_BACKGROUNDS = new Set(['midnight','ocean','sunset','forest','violet','rose','light','winter_snow','winter_aurora','winter_night','winter_gold','winter_frost','winter_tree_hat']);
const PROFILE_FRAMES = new Set(['none','gold','neon','rainbow','diamond','orbit','flame','discord','winter_ice','winter_snow','winter_crystal','winter_candy','winter_crown']);
const PROFILE_IMAGE_RE = /^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
function cleanProfileImage(value, maxLength = 230000) {
  return typeof value === 'string' && value.length <= maxLength && PROFILE_IMAGE_RE.test(value) ? value : '';
}
function sanitizeProfile(value = {}) {
  const avatar = PROFILE_AVATARS.has(value.avatar) ? value.avatar : cleanProfileImage(value.avatar) || '🙂';
  const background = PROFILE_BACKGROUNDS.has(value.background) ? value.background : cleanProfileImage(value.background) || 'midnight';
  const appBackground = cleanProfileImage(value.appBackground);
  return {
    avatar,
    background,
    frame: PROFILE_FRAMES.has(value.frame) ? value.frame : 'none',
    bubbles: value.bubbles === 'light' ? 'light' : 'dark',
    appTheme: value.appTheme === 'light' ? 'light' : 'dark',
    appBackground,
    adventClaims: Array.isArray(value.adventClaims) ? [...new Set(value.adventClaims.filter(x => /^2026-12-(2[7-9]|3[01])$|^2027-01-(0[1-9]|10)$/.test(x)))].slice(0, 15) : [],
    adventUnlocked: Array.isArray(value.adventUnlocked) ? [...new Set(value.adventUnlocked.filter(x => ADVENT_REWARDS.some(reward => reward.id === x)))].slice(0, 15) : [],
    treeDecorations: Array.isArray(value.treeDecorations) ? value.treeDecorations.filter(x => x && ADVENT_REWARDS.some(r => r.treeItem?.id === x.id) && Number.isFinite(x.x) && Number.isFinite(x.y) && x.x >= 40 && x.x <= 360 && x.y >= 55 && x.y <= 440 && (ADVENT_REWARDS.find(r=>r.treeItem?.id===x.id)?.treeItem.kind !== 'garland' || (Number.isFinite(x.x2)&&Number.isFinite(x.y2)&&x.x2>=40&&x.x2<=360&&x.y2>=55&&x.y2<=440))).slice(0,15).map(x=>({id:x.id,x:Math.round(x.x),y:Math.round(x.y),...(Number.isFinite(x.x2)?{x2:Math.round(x.x2),y2:Math.round(x.y2)}:{})})) : [],
    treeGrandReward: value.treeGrandReward === true
  };
}

function getUser(nick) {
  let u = registry.get(nick);

  if (!u) {
    u = { friends: new Set(), friendRequestsIn: new Set(), friendRequestsOut: new Set(), socketId: null, ownerUid: null, lastSeen: null, profile: { avatar: '🙂', background: 'midnight', frame: 'none', bubbles: 'dark', appTheme: 'dark', appBackground: '' } };
    registry.set(nick, u);
  }

  return u;
}

// Друзья, переписки, группы и профили хранятся в PostgreSQL, если задан DATABASE_URL.
function applyDatabase(raw) {
  if (!raw || typeof raw !== 'object') return;
  for (const [nick, v] of Object.entries(raw)) {
    if (['_messages', '_groups', '_reports', '_moderation', '_pushTokens', '_adminAudit'].includes(nick)) continue;
    const clean = cleanNick(nick);
    if (!clean || !v || typeof v !== 'object') continue;
    const u = getUser(clean);
    u.ownerUid = typeof v.ownerUid === 'string' ? v.ownerUid : null;
    if (v.profile && typeof v.profile === 'object') u.profile = sanitizeProfile(v.profile);
    for (const f of Array.isArray(v.friends) ? v.friends : []) {
      const friend = cleanNick(f);
      if (friend) u.friends.add(friend);
    }
    for (const f of Array.isArray(v.friendRequestsIn) ? v.friendRequestsIn : []) {
      const name = cleanNick(f); if (name) u.friendRequestsIn.add(name);
    }
    for (const f of Array.isArray(v.friendRequestsOut) ? v.friendRequestsOut : []) {
      const name = cleanNick(f); if (name) u.friendRequestsOut.add(name);
    }
  }
  for (const [id, report] of Object.entries(raw._reports || {})) if (report && typeof report === 'object') reports.set(id, report);
  if (Array.isArray(raw._adminAudit)) adminAudit.push(...raw._adminAudit.slice(-500));
  for (const [uid, value] of Object.entries(raw._moderation || {})) if (value && typeof value === 'object') moderation.set(uid, value);
  for (const [uid, value] of Object.entries(raw._pushTokens || {})) if (Array.isArray(value)) pushTokens.set(uid, value.slice(0, 10));
  for (const [key, list] of Object.entries(raw._messages || {})) {
    if (Array.isArray(list)) conversations.set(key, list.slice(-MAX_MESSAGES_PER_CHAT));
  }
  for (const [id, group] of Object.entries(raw._groups || {})) {
    if (group && Array.isArray(group.members) && Array.isArray(group.channels)) groups.set(id, group);
  }
}

function createDatabaseSnapshot() {
  const out = {};
  for (const [nick, u] of registry) {
    if (u.friends.size || u.ownerUid) {
      out[nick] = { friends: [...u.friends], friendRequestsIn: [...(u.friendRequestsIn || [])], friendRequestsOut: [...(u.friendRequestsOut || [])], ownerUid: u.ownerUid || null, profile: sanitizeProfile(u.profile) };
    }
  }
  out._messages = Object.fromEntries(conversations);
  out._groups = Object.fromEntries(groups);
  out._reports = Object.fromEntries(reports);
  out._adminAudit = adminAudit.slice(-500);
  out._moderation = Object.fromEntries(moderation);
  out._pushTokens = Object.fromEntries(pushTokens);
  return out;
}

let saveTimer = null;
let saveQueue = Promise.resolve();

async function writeDatabase() {
  const out = createDatabaseSnapshot();
  try {
    if (sql) {
      await sql`INSERT INTO screen_call_state (id, payload, updated_at)
        VALUES (1, ${JSON.stringify(out)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE
        SET payload = EXCLUDED.payload, updated_at = NOW()`;
    } else {
      const tempFile = DATA_FILE + '.tmp';
      try {
        fs.writeFileSync(tempFile, JSON.stringify(out, null, 2), 'utf8');
        fs.renameSync(tempFile, DATA_FILE);
      } catch (error) {
        try { if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile); } catch {}
        throw error;
      }
    }
    return true;
  } catch (error) {
    console.error('Не удалось сохранить базу данных:', error.message);
    return false;
  }
}

function queueSave() {
  saveQueue = saveQueue.then(() => writeDatabase()).catch(error => {
    console.error('Ошибка очереди сохранения:', error.message);
    return false;
  });
  return saveQueue;
}

async function flushSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  return queueSave();
}

function save() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    queueSave();
  }, 400);
}

async function loadDatabase() {
  if (sql) {
    await sql`CREATE TABLE IF NOT EXISTS screen_call_state (
      id SMALLINT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    const rows = await sql`SELECT payload FROM screen_call_state WHERE id = 1`;
    if (rows.length && rows[0].payload) {
      applyDatabase(rows[0].payload);
      console.log(`  PostgreSQL подключён; профилей в базе: ${registry.size}`);
      return;
    }
    console.log('  PostgreSQL пустая — проверяю старую локальную базу для первого переноса');
  }

  const candidates = [...new Set([DATA_FILE, path.join('/var/data', 'data.json'), LEGACY_DATA_FILE])];
  for (const sourceFile of candidates) {
    try {
      if (!fs.existsSync(sourceFile)) continue;
      const raw = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
      applyDatabase(raw);
      console.log(`  загружена локальная база; профилей: ${registry.size}`);
      if (sql) {
        console.log('  переношу локальную базу в PostgreSQL');
        if (!(await writeDatabase())) throw new Error('Не удалось записать старую базу в PostgreSQL');
      }
      return;
    } catch (error) {
      console.error('Не удалось прочитать/перенести базу из', sourceFile, error.message);
      throw error;
    }
  }
  console.log(sql ? '  PostgreSQL готова; старой локальной базы не найдено' : '  локальная база пустая — первый запуск');
}

const isOnline = (nick) => !!registry.get(nick)?.socketId;

function friendRequestView(nick) {
  const user = registry.get(nick);
  if (!user) return { incoming: [], outgoing: [] };
  return {
    incoming: [...(user.friendRequestsIn || [])].map(name => ({ name, profile: sanitizeProfile(registry.get(name)?.profile) })),
    outgoing: [...(user.friendRequestsOut || [])].map(name => ({ name, profile: sanitizeProfile(registry.get(name)?.profile) }))
  };
}

function friendList(nick) {
  const u = registry.get(nick);

  if (!u) return [];

  return [...u.friends]
    .sort((a, b) => a.localeCompare(b, 'ru'))
    .map((name) => ({
      name,
      online: isOnline(name),
      profile: sanitizeProfile(registry.get(name)?.profile),
    }));
}

function notifyFriends(nick, online) {
  const u = registry.get(nick);

  if (!u) return;

  for (const f of u.friends) {
    const fu = registry.get(f);

    if (fu?.socketId) {
      io.to(fu.socketId).emit('friend-presence', {
        name: nick,
        online,
      });
    }
  }
}

function cancelCallsOf(nick, exceptId) {
  for (const [id, c] of pendingCalls) {
    if (exceptId && id === exceptId) continue;
    if (c.from !== nick && c.to !== nick) continue;

    clearTimeout(c.timer);
    pendingCalls.delete(id);

    const other = c.from === nick ? c.to : c.from;
    const os = registry.get(other)?.socketId;

    if (os) {
      io.to(os).emit('call-cancelled', { callId: id });
    }
  }
}

/* ================= сокеты ================= */

io.on('connection', (socket) => {
  function leaveRoom() {
    const room = socket.data.room;

    if (!room) return;

    socket.data.room = null;
    socket.leave(room);

    const peers = rooms.get(room);

    if (!peers) {
      rooms.delete(room);
      return;
    }

    peers.delete(socket.id);

    // Clear the other participant's server-side room state as well.
    // Otherwise their next call is rejected as "already in a call".
    for (const peerId of peers) {
      const peerSocket = io.sockets.sockets.get(peerId);

      if (peerSocket) {
        peerSocket.data.room = null;
        peerSocket.leave(room);
        peerSocket.emit('call-ended', {
          reason: 'peer-left',
        });
      }
    }

    rooms.delete(room);
  }

  function detach() {
    const nick = socket.data.nickname;
    if (!nick) return;

    const room = socket.data.room;
    const uid = socket.data.firebaseUid;
    socket.data.nickname = null;

    // Если участник был в звонке, сохраняем комнату на 30 секунд.
    if (room && uid) {
      const previous = disconnectedSessions.get(uid);
      if (previous) clearTimeout(previous.timer);

      disconnectedSessions.set(uid, {
        nick,
        room,
        oldSocketId: socket.id,
        timer: setTimeout(() => {
          const current = disconnectedSessions.get(uid);
          if (!current || current.oldSocketId !== socket.id) return;
          disconnectedSessions.delete(uid);
          leaveRoom();
          cancelCallsOf(nick);
        }, RECONNECT_GRACE_MS),
      });
    } else {
      cancelCallsOf(nick);
    }

    const u = registry.get(nick);
    if (u && u.socketId === socket.id) {
      u.socketId = null;
      u.lastSeen = Date.now();
      notifyFriends(nick, false);
    }
  }

  /* --- вход --- */

  socket.on('register', (raw) => {
    const nick = cleanNick(raw);

    if (!nick) {
      return socket.emit(
        'register-error',
        'Ник: буквы, цифры, _ и -, до 20 символов'
      );
    }

    if (socket.data.nickname === nick) {
      socket.emit('registered', {
        nickname: nick,
        friends: friendList(nick),
      });

      return;
    }

    detach();

    const uid = socket.data.firebaseUid;
    if (!uid) {
      return socket.emit('register-error', 'Войди через подтверждённую почту');
    }

    const user = getUser(nick);
    if (user.ownerUid && user.ownerUid !== uid) {
      return socket.emit('register-error', 'Этот ник уже занят. Выбери другой.');
    }

    const previousNick = [...registry.entries()].find(([name, item]) =>
      item.ownerUid === uid && name !== nick
    )?.[0];
    if (previousNick) {
      return socket.emit('register-error', `У твоего аккаунта уже есть ник «${previousNick}».`);
    }

    user.ownerUid = uid;
    save();

    // Восстанавливаем комнату звонка после краткого разрыва Socket.IO.
    let restoredRoom = null;
    const savedSession = disconnectedSessions.get(uid);
    if (savedSession && savedSession.nick === nick) {
      clearTimeout(savedSession.timer);
      disconnectedSessions.delete(uid);

      const peers = rooms.get(savedSession.room);
      if (peers && peers.has(savedSession.oldSocketId)) {
        peers.delete(savedSession.oldSocketId);
        peers.add(socket.id);
        restoredRoom = savedSession.room;
        socket.join(restoredRoom);
        socket.data.room = restoredRoom;
      }
    }

    if (user.socketId && user.socketId !== socket.id) {
      const old = io.sockets.sockets.get(user.socketId);

      if (old) {
        old.emit('kicked');
        old.data.nickname = null;
        old.disconnect(true);
      }
    }

    user.socketId = socket.id;
    user.lastSeen = null;
    socket.data.nickname = nick;
    if (!user.profile.treeGrandReward && adventTodayKey() > ADVENT_END && (user.profile.treeDecorations || []).length === 15) {
      user.profile = sanitizeProfile({ ...user.profile, background:'winter_tree_hat', treeGrandReward:true });
      save();
    }

    socket.emit('registered', {
      nickname: nick,
      friends: friendList(nick),
      profile: sanitizeProfile(user.profile),
      callRestored: !!restoredRoom,
    });
    const accountModeration = moderation.get(uid);
    if (accountModeration?.warning?.message) socket.emit('moderation-warning', { strikes: accountModeration.warning.strikes, message: accountModeration.warning.message });

    if (restoredRoom) {
      socket.emit('call-restored', { roomId: restoredRoom });
      socket.to(restoredRoom).emit('peer-reconnected', { nickname: nick });
    }

    notifyFriends(nick, true);
  });

  socket.on('get-friend-profile', rawNickname => {
    const requester = socket.data.nickname;
    const targetNick = cleanNick(rawNickname);
    if (!requester || !targetNick || targetNick === requester) return;
    const requesterUser = registry.get(requester);
    const targetUser = registry.get(targetNick);
    if (!requesterUser?.friends.has(targetNick) || !targetUser?.friends.has(requester)) return;
    const friendCards = [...targetUser.friends].map(name => {
      const friendUser = registry.get(name);
      return { name, profile: friendUser ? sanitizeProfile(friendUser.profile) : { avatar:'🙂', background:'midnight', frame:'none' } };
    });
    socket.emit('friend-profile-data', { nickname: targetNick, profile: sanitizeProfile(targetUser.profile), friends: friendCards });
  });

  socket.on('profile-update', rawProfile => {
    const nick = socket.data.nickname;
    if (!nick) return;
    const user = registry.get(nick);
    const incoming = sanitizeProfile(rawProfile);
    if (incoming.background === 'winter_tree_hat' && user.profile.treeGrandReward !== true) incoming.background = user.profile.background || 'midnight';
    const unlocked = new Set(user.profile.adventUnlocked || []);
    for (const [type, field, fallback] of [['avatar','avatar','🙂'],['background','background','midnight'],['frame','frame','none']]) {
      const exclusive = ADVENT_REWARDS.find(reward => reward.type === type && reward.value === incoming[field]);
      if (exclusive && !unlocked.has(exclusive.id)) incoming[field] = user.profile[field] || fallback;
    }
    incoming.adventClaims = user.profile.adventClaims || [];
    incoming.adventUnlocked = user.profile.adventUnlocked || [];
    const ownedTreeIds = new Set(ADVENT_REWARDS.filter(r => incoming.adventUnlocked.includes(r.id)).map(r => r.treeItem?.id).filter(Boolean));
    incoming.treeDecorations = incoming.treeDecorations.filter(item => ownedTreeIds.has(item.id));
    if (incoming.treeDecorations.length === 15 && !user.profile.treeCompletedAt) incoming.treeCompletedAt = adventTodayKey();
    else incoming.treeCompletedAt = user.profile.treeCompletedAt || '';
    incoming.treeGrandReward = user.profile.treeGrandReward === true;
    user.profile = incoming;
    save();
    socket.emit('profile-updated', user.profile);
    const recipients = new Set(user.friends);
    for (const group of groups.values()) if (group.members.includes(nick)) for (const member of group.members) if (member !== nick) recipients.add(member);
    for (const member of recipients) {
      const target = registry.get(member)?.socketId;
      if (target) io.to(target).emit('friend-profile-updated', { nickname: nick, profile: user.profile });
    }
  });

  socket.on('advent-claim', requestedDay => {
    const nick = socket.data.nickname;
    if (!nick) return;
    const today = adventTodayKey();
    if (today < ADVENT_START || today > ADVENT_END) return socket.emit('advent-claim-error', 'Новогодний календарь уже закрыт.');
    const start = new Date(ADVENT_START + 'T12:00:00Z');
    const current = new Date(today + 'T12:00:00Z');
    const day = Math.floor((current - start) / 86400000) + 1;
    if (Number(requestedDay) !== day || day < 1 || day > ADVENT_REWARDS.length) {
      return socket.emit('advent-claim-error', 'Эту ячейку можно открыть только в свой день.');
    }
    const reward = ADVENT_REWARDS[day - 1];
    const user = registry.get(nick);
    const claims = new Set(user.profile.adventClaims || []);
    const unlocked = new Set(user.profile.adventUnlocked || []);
    if (claims.has(today) || unlocked.has(reward.id)) return socket.emit('advent-claim-error', 'Подарок за сегодня уже получен.');
    claims.add(today);
    unlocked.add(reward.id);
    user.profile = sanitizeProfile({ ...user.profile, adventClaims: [...claims], adventUnlocked: [...unlocked] });
    save();
    socket.emit('advent-claimed', { day, reward, profile: user.profile });
    const recipients = new Set(user.friends);
    for (const group of groups.values()) if (group.members.includes(nick)) for (const member of group.members) if (member !== nick) recipients.add(member);
    for (const member of recipients) {
      const target = registry.get(member)?.socketId;
      if (target) io.to(target).emit('friend-profile-updated', { nickname: nick, profile: user.profile });
    }
  });

  socket.on('report-user', payload => {
    const reporterNickname = socket.data.nickname;
    const reporterUid = socket.data.firebaseUid;
    const targetNickname = cleanNick(payload?.nickname);
    const reason = String(payload?.reason || '').trim().slice(0, 120);
    const details = String(payload?.details || '').trim().slice(0, 1000);
    if (!reporterNickname || !reporterUid || !targetNickname || targetNickname === reporterNickname || !reason) return;
    const target = registry.get(targetNickname);
    if (!target?.ownerUid) return socket.emit('toast', 'Не удалось найти аккаунт этого пользователя.');
    const id = 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    const related = conversations.get(chatKey(reporterNickname, targetNickname)) || [];
    const chatExcerpt = related.slice(-12).map(m => ({ from: m.from, text: String(m.text || '').slice(0, 1000), at: m.at }));
    reports.set(id, { id, reporterUid, reporterNickname, targetUid: target.ownerUid, targetNickname, reason, details, chatExcerpt, status: 'pending', createdAt: Date.now() });
    save(); socket.emit('report-submitted');
  });

  /* --- Discord-like groups and channels --- */
  function groupView(group) {
    return { id: group.id, name: group.name, owner: group.owner, members: group.members, avatar: group.avatar || '', channels: group.channels };
  }
  function sendGroups(nick) {
    const target = registry.get(nick)?.socketId;
    if (!target) return;
    io.to(target).emit('groups-list', [...groups.values()].filter(g => g.members.includes(nick)).map(groupView));
  }
  socket.on('groups-list', () => { if (socket.data.nickname) sendGroups(socket.data.nickname); });
  socket.on('group-create', payload => {
    const nick = socket.data.nickname, name = String(payload?.name || '').trim().slice(0, 40);
    if (!nick || !name) return;
    const id = 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const group = { id, name, owner: nick, members: [nick], channels: [{id:'general',name:'общий',type:'text'},{id:'voice',name:'Голосовой',type:'voice'}], messages: {} };
    groups.set(id, group); save(); sendGroups(nick); socket.emit('group-created', { group: groupView(group) });
  });
  socket.on('group-invite', payload => {
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || '')), target = cleanNick(payload?.nickname);
    if (!nick || !group || group.owner !== nick || !target || target === nick) return;
    if (!registry.get(nick)?.friends.has(target)) return socket.emit('toast', 'Добавить можно только друга');
    if (!group.members.includes(target)) group.members.push(target);
    save(); sendGroups(nick); sendGroups(target);
    const targetId = registry.get(target)?.socketId; if (targetId) io.to(targetId).emit('toast', 'Тебя добавили в группу «' + group.name + '»');
  });
  socket.on('group-channel-create', payload => {
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || ''));
    const name = String(payload?.name || '').trim().replace(/[^\p{L}\p{N}_-]/gu, '-').slice(0, 24);
    const type = payload?.type === 'voice' ? 'voice' : 'text';
    if (!nick || !group || group.owner !== nick || !name) return;
    if (group.channels.some(c => c.name.toLowerCase() === name.toLowerCase())) return socket.emit('toast', 'Такой канал уже есть');
    group.channels.push({ id: 'c_' + Date.now().toString(36), name, type }); save();
    for (const member of group.members) sendGroups(member);
  });

  function closeGroupVoiceChannel(groupId, channelId) {
    const key = groupId + ':' + channelId;
    const peers = groupVoiceRooms.get(key);
    if (!peers) return;
    for (const socketId of [...peers]) {
      const peerSocket = io.sockets.sockets.get(socketId);
      if (peerSocket) {
        peerSocket.emit('group-voice-force-left', { groupId, channelId });
        peerSocket.leave('gv:' + key);
        peerSocket.data.groupVoice = null;
      }
    }
    groupVoiceRooms.delete(key);
  }

  socket.on('group-channel-delete', payload => {
    const nick = socket.data.nickname;
    const group = groups.get(String(payload?.groupId || ''));
    const channelId = String(payload?.channelId || '');
    if (!nick || !group || group.owner !== nick) return socket.emit('toast', 'Удалять каналы может только создатель группы');
    const channel = group.channels.find(ch => ch.id === channelId);
    if (!channel) return;
    if (channel.type === 'text' && group.channels.filter(ch => ch.type === 'text').length <= 1) {
      return socket.emit('toast', 'В группе должен остаться хотя бы один текстовый канал');
    }
    if (channel.type === 'voice') closeGroupVoiceChannel(group.id, channelId);
    group.channels = group.channels.filter(ch => ch.id !== channelId);
    delete group.messages[channelId];
    save();
    for (const member of group.members) {
      const target = registry.get(member)?.socketId;
      if (target) io.to(target).emit('group-channel-deleted', { groupId: group.id, channelId, group: groupView(group) });
    }
  });

  socket.on('group-delete', payload => {
    const nick = socket.data.nickname;
    const group = groups.get(String(payload?.groupId || ''));
    if (!nick || !group || group.owner !== nick) return socket.emit('toast', 'Удалить группу может только её создатель');
    for (const channel of group.channels) {
      if (channel.type === 'voice') closeGroupVoiceChannel(group.id, channel.id);
    }
    groups.delete(group.id);
    save();
    for (const member of group.members) {
      const target = registry.get(member)?.socketId;
      if (target) io.to(target).emit('group-deleted', { groupId: group.id, groupName: group.name });
      sendGroups(member);
    }
    socket.emit('toast', 'Группа «' + group.name + '» удалена');
  });

  socket.on('group-media-set', async payload => {
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || ''));
    const channelId = String(payload?.channelId || ''), key = String(payload?.key || '');
    if (!nick || !group || group.owner !== nick || !s3) return;
    const channel = channelId ? group.channels.find(ch => ch.id === channelId && ch.type === 'text') : null;
    const prefix = channel ? 'avatars/channels/' + group.id + '/' + channelId + '/' : 'avatars/groups/' + group.id + '/';
    if (!key.startsWith(prefix)) return;
    try { await s3.send(new HeadObjectCommand({ Bucket: FILE_BUCKET, Key: key })); if (channel) channel.avatar = key; else group.avatar = key; save(); for (const member of group.members) sendGroups(member); socket.emit('toast', channel ? 'Фото канала обновлено' : 'Фото группы обновлено'); }
    catch { socket.emit('toast', 'Не удалось сохранить фото. Попробуй загрузить ещё раз.'); }
  });

  socket.on('group-chat-history', payload => {
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || '')), channelId = String(payload?.channelId || '');
    if (!nick || !group?.members.includes(nick) || !group.channels.some(c => c.id === channelId && c.type === 'text')) return;
    socket.emit('group-chat-history', { groupId: group.id, channelId, messages: (group.messages[channelId] || []).slice(-MAX_MESSAGES_PER_CHAT) });
  });
  socket.on('group-chat-send', async payload => {
    if (rejectIfMuted(socket)) return;
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || '')), channelId = String(payload?.channelId || ''), body = String(payload?.text || '').trim().slice(0, 2000), attachment = payload?.attachment;
    if (!nick || !group?.members.includes(nick) || (!body && !attachment) || !group.channels.some(c => c.id === channelId && c.type === 'text')) return;
    if (attachment && (!s3 || !String(attachment.key || '').startsWith('groups/' + group.id + '/' + channelId + '/') || !Number.isSafeInteger(Number(attachment.size)) || Number(attachment.size) < 1 || Number(attachment.size) > MAX_UPLOAD_BYTES)) return;
    if (attachment) { try { const h = await s3.send(new HeadObjectCommand({ Bucket: FILE_BUCKET, Key: attachment.key })); if (Number(h.ContentLength) !== Number(attachment.size)) return; } catch { return; } }
    const message = { id: 'gm_' + Date.now() + '_' + Math.random().toString(36).slice(2,8), from: nick, text: body, ...(attachment ? { attachment: { key: attachment.key, name: safeFileName(attachment.name), type: String(attachment.type || 'application/octet-stream').slice(0,160), size: Number(attachment.size) } } : {}), at: Date.now() };
    group.messages[channelId] ||= []; group.messages[channelId].push(message); group.messages[channelId] = group.messages[channelId].slice(-MAX_MESSAGES_PER_CHAT); save();
    // Отправитель тоже получает событие, чтобы сообщение сразу появилось у него в открытом канале.
    socket.emit('group-chat-message', { groupId: group.id, channelId, message });
    for (const member of group.members) {
      if (member === nick) continue;
      const target = registry.get(member)?.socketId;
      if (target) io.to(target).emit('group-chat-message', { groupId: group.id, channelId, message });
      else void sendPushToNickname(member, 'Сообщение в группе ' + group.name, nick + ': ' + body, { type: 'group', groupId: group.id, channelId });
    }
  });
  /* --- Group voice mesh signalling --- */
  function removeGroupVoice(sock, groupId, channelId) {
    const key = groupId + ':' + channelId, peers = groupVoiceRooms.get(key); if (!peers) return;
    peers.delete(sock.id); sock.leave('gv:' + key); sock.to('gv:' + key).emit('group-voice-peer-left', { peerId: sock.id });
    if (!peers.size) groupVoiceRooms.delete(key);
  }
  socket.on('group-voice-join', payload => {
    const nick = socket.data.nickname, group = groups.get(String(payload?.groupId || '')), channelId = String(payload?.channelId || '');
    if (!nick || !group?.members.includes(nick) || !group.channels.some(c => c.id === channelId && c.type === 'voice')) return;
    if (socket.data.groupVoice) removeGroupVoice(socket, socket.data.groupVoice.groupId, socket.data.groupVoice.channelId);
    const key = group.id + ':' + channelId, peers = groupVoiceRooms.get(key) || new Set();
    const list = [...peers].map(id => ({ id, nickname: io.sockets.sockets.get(id)?.data.nickname || 'Участник' }));
    peers.add(socket.id); groupVoiceRooms.set(key, peers); socket.join('gv:' + key); socket.data.groupVoice = { groupId: group.id, channelId };
    socket.emit('group-voice-peers', { groupId: group.id, channelId, peers: list });
    socket.to('gv:' + key).emit('group-voice-peer-joined', { id: socket.id, nickname: nick });
  });
  socket.on('group-voice-signal', payload => {
    const room = socket.data.groupVoice; if (!room || !payload?.to || !payload?.data) return;
    const peers = groupVoiceRooms.get(room.groupId + ':' + room.channelId); if (!peers?.has(socket.id) || !peers.has(payload.to)) return;
    io.to(payload.to).emit('group-voice-signal', { from: socket.id, data: payload.data });
  });
  socket.on('group-voice-leave', () => {
    const room = socket.data.groupVoice; if (!room) return;
    removeGroupVoice(socket, room.groupId, room.channelId); socket.data.groupVoice = null;
  });

  /* --- друзья --- */

  socket.on('friend-requests-get', () => {
    const nick = socket.data.nickname;
    if (nick) socket.emit('friend-requests', friendRequestView(nick));
  });

  socket.on('add-friend', (raw) => {
    const me = socket.data.nickname;
    if (!me) return;
    const friend = cleanNick(raw);
    if (!friend) return socket.emit('toast', 'Введи ник друга');
    if (friend === me) return socket.emit('toast', 'Это твой собственный ник');
    const target = registry.get(friend);
    if (!target?.ownerUid) return socket.emit('toast', 'Пользователь с таким ником не найден');
    const mine = getUser(me), theirs = getUser(friend);
    if (mine.friends.has(friend)) return socket.emit('toast', 'Вы уже друзья');
    if (mine.friendRequestsOut.has(friend)) return socket.emit('toast', 'Заявка уже отправлена');
    if (mine.friendRequestsIn.has(friend)) return socket.emit('toast', 'Этот пользователь уже отправил тебе заявку — открой входящие');
    mine.friendRequestsOut.add(friend);
    theirs.friendRequestsIn.add(me);
    save();
    socket.emit('friend-requests', friendRequestView(me));
    const targetSocket = theirs.socketId;
    if (targetSocket) io.to(targetSocket).emit('friend-requests', friendRequestView(friend));
    socket.emit('toast', 'Заявка в друзья отправлена');
  });

  socket.on('friend-request-accept', raw => {
    const me = socket.data.nickname;
    const friend = cleanNick(raw);
    if (!me || !friend) return;
    const mine = getUser(me), theirs = getUser(friend);
    if (!mine.friendRequestsIn.has(friend) || !theirs.friendRequestsOut.has(me)) return socket.emit('toast', 'Заявка уже недоступна');
    mine.friendRequestsIn.delete(friend); theirs.friendRequestsOut.delete(me);
    mine.friends.add(friend); theirs.friends.add(me);
    save();
    socket.emit('friends', friendList(me));
    socket.emit('friend-requests', friendRequestView(me));
    if (theirs.socketId) {
      io.to(theirs.socketId).emit('friends', friendList(friend));
      io.to(theirs.socketId).emit('friend-requests', friendRequestView(friend));
      io.to(theirs.socketId).emit('toast', me + ' принял твою заявку в друзья');
    }
    socket.emit('toast', 'Теперь вы друзья!');
  });

  socket.on('friend-request-decline', raw => {
    const me = socket.data.nickname;
    const friend = cleanNick(raw);
    if (!me || !friend) return;
    const mine = getUser(me), theirs = getUser(friend);
    mine.friendRequestsIn.delete(friend); theirs.friendRequestsOut.delete(me);
    save();
    socket.emit('friend-requests', friendRequestView(me));
    if (theirs.socketId) io.to(theirs.socketId).emit('friend-requests', friendRequestView(friend));
    socket.emit('toast', 'Заявка отклонена');
  });

  socket.on('remove-friend', (raw) => {
    const me = socket.data.nickname;

    if (!me) return;

    const friend = cleanNick(raw);

    getUser(me).friends.delete(friend);

    if (registry.get(friend)) {
      registry.get(friend).friends.delete(me);
    }

    save();

    socket.emit('friends', friendList(me));

    const fs2 = registry.get(friend)?.socketId;

    if (fs2) {
      io.to(fs2).emit('friends', friendList(friend));
    }
  });

  /* --- личный чат --- */

  socket.on('chat-history', (raw) => {
    const me = socket.data.nickname;
    const peer = cleanNick(raw);
    if (!me || !peer || peer === me) return;

    const mine = registry.get(me)?.friends;
    const theirs = registry.get(peer)?.friends;
    if (!mine?.has(peer) || !theirs?.has(me)) {
      return socket.emit('toast', 'Чат доступен только друзьям');
    }

    socket.emit('chat-history', {
      peer,
      messages: conversations.get(chatKey(me, peer)) || [],
    });
  });

  socket.on('chat-send', async (payload) => {
    if (rejectIfMuted(socket)) return;
    const me = socket.data.nickname;
    const to = cleanNick(payload?.to);
    const body = String(payload?.text ?? '').trim().slice(0, 2000), attachment = payload?.attachment;
    if (!me || !to || to === me || (!body && !attachment)) return;

    const mine = registry.get(me)?.friends;
    const theirs = registry.get(to)?.friends;
    if (!mine?.has(to) || !theirs?.has(me)) {
      return socket.emit('toast', 'Сообщения можно отправлять только друзьям');
    }

    const key = chatKey(me, to);
    const list = conversations.get(key) || [];
    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      from: me,
      to,
      text: body,
      ...(attachment && s3 && String(attachment.key || '').startsWith('direct/' + encodeURIComponent([me,to].sort()[0]) + '/' + encodeURIComponent([me,to].sort()[1]) + '/') && Number.isSafeInteger(Number(attachment.size)) && Number(attachment.size) > 0 && Number(attachment.size) <= MAX_UPLOAD_BYTES ? { attachment: { key: attachment.key, name: safeFileName(attachment.name), type: String(attachment.type || 'application/octet-stream').slice(0,160), size: Number(attachment.size) } } : {}),
      at: Date.now(),
    };

    if (attachment && !message.attachment) return;
    if (message.attachment) { try { const h = await s3.send(new HeadObjectCommand({ Bucket: FILE_BUCKET, Key: message.attachment.key })); if (Number(h.ContentLength) !== message.attachment.size) return; } catch { return; } }
    list.push(message);
    conversations.set(key, list.slice(-MAX_MESSAGES_PER_CHAT));
    save();

    socket.emit('chat-message', message);

    const targetId = registry.get(to)?.socketId;
    if (targetId) io.to(targetId).emit('chat-message', message);
    else void sendPushToNickname(to, 'Сообщение от ' + me, body, { type: 'direct', from: me });
  });

  /* --- звонок --- */

  socket.on('call', (raw) => {
    const me = socket.data.nickname;

    if (!me) return;

    if (socket.data.room) {
      return socket.emit('toast', 'Ты уже в звонке');
    }

    const to = cleanNick(raw);
    const targetId = registry.get(to)?.socketId;

    if (!targetId) {
      void sendPushToNickname(to, 'Пропущенный звонок', `${me} пытался тебе позвонить. Нажми, чтобы открыть Screen Call и перезвонить.`, { type: 'missed_call', from: me });
      socket.emit('call-failed', { to, reason: 'offline' });
      return;
    }

    if (to === me) return;

    cancelCallsOf(me);

    const callId = Math.random().toString(36).slice(2, 10);

    const timer = setTimeout(() => {
      pendingCalls.delete(callId);

      socket.emit('call-failed', {
        reason: 'no-answer',
        to,
      });
      void sendPushToNickname(to, 'Пропущенный звонок', `${me} звонил тебе в Screen Call. Нажми, чтобы открыть приложение и перезвонить.`, { type: 'missed_call', from: me });

      io.to(targetId).emit('call-cancelled', { callId });
    }, 45000);

    pendingCalls.set(callId, {
      from: me,
      to,
      timer,
    });

    socket.emit('calling', {
      callId,
      to,
    });

    io.to(targetId).emit('incoming-call', {
      callId,
      from: me,
    });
  });

  socket.on('call-accept', (payload) => {
    const me = socket.data.nickname;
    const callId = String(payload?.callId || '');
    const c = pendingCalls.get(callId);

    if (!c || c.to !== me || socket.data.room) return;

    clearTimeout(c.timer);
    pendingCalls.delete(callId);

    const callerId = registry.get(c.from)?.socketId;
    const caller = callerId
      ? io.sockets.sockets.get(callerId)
      : null;

    if (!caller) {
      return socket.emit('toast', `${c.from} уже не в сети`);
    }

    rooms.set(callId, new Set([caller.id, socket.id]));

    caller.join(callId);
    socket.join(callId);

    caller.data.room = callId;
    socket.data.room = callId;

    caller.emit('call-started', {
      roomId: callId,
      peer: me,
      initiator: true,
    });

    socket.emit('call-started', {
      roomId: callId,
      peer: c.from,
      initiator: false,
    });
  });

  socket.on('call-decline', (payload) => {
    const callId = String(payload?.callId || '');
    const c = pendingCalls.get(callId);

    if (!c) return;

    clearTimeout(c.timer);
    pendingCalls.delete(callId);

    const callerId = registry.get(c.from)?.socketId;

    if (callerId) {
      io.to(callerId).emit('call-declined', {
        by: c.to,
      });
    }
  });

  socket.on('call-cancel', () => {
    const me = socket.data.nickname;

    if (me) {
      cancelCallsOf(me);
    }
  });

  socket.on('hangup', () => leaveRoom());

  /* --- медиа-сигнализация --- */

  socket.on('signal', (payload) => {
    const room = socket.data.room;

    if (!room || !payload?.data) return;

    socket.to(room).emit('signal', {
      from: socket.id,
      data: payload.data,
    });
  });

  socket.on('disconnect', () => {
    if (socket.data.groupVoice) { const r = socket.data.groupVoice; removeGroupVoice(socket, r.groupId, r.channelId); socket.data.groupVoice = null; }
    detach();
  });
});

/* ================= запуск ================= */

const BASE_PORT = Number(process.env.PORT) || 3000;
const STRICT = process.env.STRICT === '1';
const MAX_TRIES = 20;

function listen(port, attempt = 0) {
  const onError = (err) => {
    if (
      err.code === 'EADDRINUSE' &&
      !STRICT &&
      attempt < MAX_TRIES
    ) {
      console.warn(`  порт ${port} занят, пробую ${port + 1}…`);

      setTimeout(() => {
        listen(port + 1, attempt + 1);
      }, 50);

      return;
    }

    if (err.code === 'EADDRINUSE') {
      console.error(
        `\n  Порт ${port} занят. Поменяй PORT в start.bat или закрой приложение.\n`
      );
    } else {
      console.error('  Не удалось запустить сервер:', err.message);
    }

    process.exit(1);
  };

  server.once('error', onError);

  server.listen(port, () => {
    server.off('error', onError);

    console.log(`\n  Звонок:  http://localhost:${port}`);
    console.log(`  Наружу:  npx cloudflared tunnel --url http://localhost:${port}\n`);
  });
}

await loadDatabase();
listen(BASE_PORT);

// Перед остановкой ждём завершения последней записи в PostgreSQL/локальную базу.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    flushSave().finally(() => server.close(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  });
}
