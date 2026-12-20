'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const IMAGES_DIR = path.join(ROOT_DIR, 'images');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const PUBLIC_UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const PUBLIC_IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const PUBLIC_DATA_PATH = path.join(PUBLIC_DIR, 'pg-data.json');
const PUBLIC_HTML_PATH = path.join(PUBLIC_DIR, 'index.html');
const DEFAULT_DATA_PATH = path.join(DATA_DIR, 'default-pg-data.json');
const DATA_PATH = path.join(DATA_DIR, 'pg-data.json');
const AUTH_PATH = path.join(DATA_DIR, 'auth.json');

const SESSION_COOKIE = 'pg_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};

function ensureDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password, salt, expectedHashHex) {
  if (!password || !salt || !expectedHashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function atomicWriteJson(filePath, value) {
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function ensureAuthStore() {
  ensureDirectories();
  if (!fs.existsSync(AUTH_PATH)) {
    const defaultPassword = process.env.ADMIN_PASSWORD || 'lokeshpg2025';
    const { salt, hash } = hashPassword(defaultPassword);
    const authConfig = {
      username: process.env.ADMIN_USERNAME || 'admin',
      salt,
      passwordHash: hash,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(AUTH_PATH, authConfig);
    return authConfig;
  }
  return JSON.parse(fs.readFileSync(AUTH_PATH, 'utf8'));
}

function readPgData() {
  ensureDirectories();
  if (!fs.existsSync(DATA_PATH)) {
    const seed = fs.readFileSync(DEFAULT_DATA_PATH, 'utf8');
    fs.writeFileSync(DATA_PATH, seed, 'utf8');
  }
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

function syncPublicBundle(data) {
  try {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
    const publicPayload = sanitizePublicPgPayload(data);

    // Copy any locally uploaded gallery images or images/ files into public/
    const gallery = Array.isArray(publicPayload.gallery) ? publicPayload.gallery : [];
    for (const item of gallery) {
      if (typeof item.src !== 'string') continue;
      if (item.src.startsWith('uploads/')) {
        const relName = item.src.slice('uploads/'.length);
        const srcFile = path.resolve(UPLOADS_DIR, relName);
        if (srcFile.startsWith(UPLOADS_DIR) && fs.existsSync(srcFile)) {
          fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
          fs.copyFileSync(srcFile, path.join(PUBLIC_UPLOADS_DIR, path.basename(srcFile)));
        }
      } else if (item.src.startsWith('images/')) {
        const relName = item.src.slice('images/'.length);
        const srcFile = path.resolve(IMAGES_DIR, relName);
        if (srcFile.startsWith(IMAGES_DIR) && fs.existsSync(srcFile)) {
          fs.mkdirSync(PUBLIC_IMAGES_DIR, { recursive: true });
          fs.copyFileSync(srcFile, path.join(PUBLIC_IMAGES_DIR, path.basename(srcFile)));
        }
      }
    }

    atomicWriteJson(PUBLIC_DATA_PATH, publicPayload);

    if (fs.existsSync(PUBLIC_HTML_PATH)) {
      const html = fs.readFileSync(PUBLIC_HTML_PATH, 'utf8');
      const safeJson = JSON.stringify(publicPayload).replace(/<\//g, '<\\/');
      const updatedHtml = html.replace(
        /<script id="pg-public-data" type="application\/json">[\s\S]*?<\/script>/,
        `<script id="pg-public-data" type="application/json">${safeJson}</script>`
      );
      if (updatedHtml !== html) {
        const tmpHtml = `${PUBLIC_HTML_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
        fs.writeFileSync(tmpHtml, updatedHtml, 'utf8');
        fs.renameSync(tmpHtml, PUBLIC_HTML_PATH);
      }
    }
  } catch (err) {
    console.warn('Warning: failed to sync public/ bundle:', err.message);
  }
}

function writePgData(data) {
  ensureDirectories();
  atomicWriteJson(DATA_PATH, data);
  syncPublicBundle(data);
}

function signToken(username, secret) {
  const payload = {
    u: username,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.u || typeof payload.exp !== 'number' || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function getAuthenticatedSession(req) {
  const auth = ensureAuthStore();
  const cookies = parseCookies(req);
  let token = cookies[SESSION_COOKIE];
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  const session = verifyToken(token, auth.sessionSecret);
  if (!session || session.u !== auth.username) return null;
  return session;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Request payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { statusCode: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function computePublicAvailability(rooms = []) {
  let totalBeds = 0;
  let occupiedBeds = 0;
  const bySharing = {};

  for (const room of rooms) {
    if (room.status === 'Maintenance') continue;
    const t = Math.max(0, Number(room.totalBeds) || 0);
    const o = Math.min(t, Math.max(0, Number(room.occupiedBeds) || 0));
    totalBeds += t;
    occupiedBeds += o;
    const key = room.sharingType || 'Other';
    if (!bySharing[key]) {
      bySharing[key] = { totalBeds: 0, availableBeds: 0 };
    }
    bySharing[key].totalBeds += t;
    bySharing[key].availableBeds += Math.max(0, t - o);
  }

  return {
    totalBeds,
    occupiedBeds,
    availableBeds: Math.max(0, totalBeds - occupiedBeds),
    bySharing,
  };
}

function sanitizePublicPgPayload(data) {
  return {
    general: data.general,
    pricing: data.pricing,
    amenities: data.amenities,
    rules: data.rules,
    gallery: data.gallery,
    contact: data.contact,
    availability: computePublicAvailability(data.rooms),
  };
}

function validateAndMergePgUpdate(current, incoming) {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    throw Object.assign(new Error('Invalid PG data payload'), { statusCode: 400 });
  }
  const allowedKeys = [
    'general',
    'pricing',
    'amenities',
    'rules',
    'gallery',
    'contact',
    'rooms',
    'residents',
    'inquiries',
  ];
  const next = { ...current };
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(incoming, key)) {
      if (['pricing', 'amenities', 'rules', 'gallery', 'rooms', 'residents', 'inquiries'].includes(key)) {
        if (!Array.isArray(incoming[key])) {
          throw Object.assign(new Error(`Field "${key}" must be an array`), { statusCode: 400 });
        }
      } else if (!incoming[key] || typeof incoming[key] !== 'object' || Array.isArray(incoming[key])) {
        throw Object.assign(new Error(`Field "${key}" must be an object`), { statusCode: 400 });
      }
      next[key] = incoming[key];
    }
  }
  return next;
}

function serveStaticFile(reqPath, res) {
  let cleanPath = decodeURIComponent(reqPath.split('?')[0]);
  if (cleanPath === '/') cleanPath = '/index.html';

  const normalized = path.posix.normalize(cleanPath);
  if (
    normalized.startsWith('/data') ||
    normalized === '/server.js' ||
    normalized === '/package.json' ||
    normalized.includes('..')
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const relativePath = normalized.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, relativePath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(fullPath).pipe(res);
  });
}

async function handleApi(req, res, urlPath) {
  const method = req.method.toUpperCase();

  if (urlPath === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, mode: 'server', timestamp: new Date().toISOString() });
  }

  if (urlPath === '/api/auth/session' && method === 'GET') {
    const session = getAuthenticatedSession(req);
    return sendJson(res, 200, {
      authenticated: Boolean(session),
      username: session ? session.u : null,
    });
  }

  if (urlPath === '/api/auth/login' && method === 'POST') {
    const body = await readJsonBody(req);
    const auth = ensureAuthStore();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (username !== auth.username || !verifyPassword(password, auth.salt, auth.passwordHash)) {
      return sendJson(res, 401, { ok: false, error: 'Invalid username or password' });
    }

    const token = signToken(auth.username, auth.sessionSecret);
    const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
    return sendJson(res, 200, { ok: true, username: auth.username }, { 'Set-Cookie': cookie });
  }

  if (urlPath === '/api/auth/logout' && method === 'POST') {
    const cookie = `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie });
  }

  if (urlPath === '/api/auth/change-password' && method === 'POST') {
    const session = getAuthenticatedSession(req);
    if (!session) return sendJson(res, 401, { ok: false, error: 'Authentication required' });

    const body = await readJsonBody(req);
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) {
      return sendJson(res, 400, { ok: false, error: 'New password must be at least 6 characters' });
    }

    const auth = ensureAuthStore();
    if (!verifyPassword(currentPassword, auth.salt, auth.passwordHash)) {
      return sendJson(res, 401, { ok: false, error: 'Current password is incorrect' });
    }

    const { salt, hash } = hashPassword(newPassword);
    auth.salt = salt;
    auth.passwordHash = hash;
    auth.updatedAt = new Date().toISOString();
    atomicWriteJson(AUTH_PATH, auth);
    return sendJson(res, 200, { ok: true });
  }

  if (urlPath === '/api/pg' && method === 'GET') {
    const data = readPgData();
    return sendJson(res, 200, sanitizePublicPgPayload(data));
  }

  if (urlPath === '/api/inquiries' && method === 'POST') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const gender = String(body.gender || '').trim();
    const sharing = String(body.sharing || '').trim();
    const moveInDate = String(body.moveInDate || '').trim();

    if (!name || !phone || !gender || !sharing) {
      return sendJson(res, 400, { ok: false, error: 'Name, phone, gender, and room type are required' });
    }

    const data = readPgData();
    const newInquiry = {
      id: `inq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      phone,
      gender,
      sharing,
      moveInDate,
      status: 'New',
      notes: '',
      createdAt: new Date().toISOString(),
    };
    data.inquiries = [newInquiry, ...(data.inquiries || [])];
    writePgData(data);
    return sendJson(res, 201, { ok: true, inquiry: newInquiry });
  }

  // Protected dashboard routes below
  const session = getAuthenticatedSession(req);
  if (!session) {
    return sendJson(res, 401, { ok: false, error: 'Authentication required' });
  }

  if (urlPath === '/api/dashboard' && method === 'GET') {
    const data = readPgData();
    return sendJson(res, 200, data);
  }

  if (urlPath === '/api/pg' && method === 'PUT') {
    const body = await readJsonBody(req, 2 * 1024 * 1024);
    const current = readPgData();
    const updated = validateAndMergePgUpdate(current, body);
    writePgData(updated);
    return sendJson(res, 200, { ok: true, data: updated });
  }

  if (urlPath.startsWith('/api/inquiries/') && (method === 'PATCH' || method === 'DELETE')) {
    const id = decodeURIComponent(urlPath.slice('/api/inquiries/'.length));
    const data = readPgData();
    const list = data.inquiries || [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) {
      return sendJson(res, 404, { ok: false, error: 'Inquiry not found' });
    }
    if (method === 'DELETE') {
      list.splice(idx, 1);
      data.inquiries = list;
      writePgData(data);
      return sendJson(res, 200, { ok: true });
    }
    const body = await readJsonBody(req);
    list[idx] = {
      ...list[idx],
      ...(body.status !== undefined ? { status: String(body.status) } : {}),
      ...(body.notes !== undefined ? { notes: String(body.notes) } : {}),
    };
    data.inquiries = list;
    writePgData(data);
    return sendJson(res, 200, { ok: true, inquiry: list[idx] });
  }

  if (urlPath === '/api/upload' && method === 'POST') {
    const body = await readJsonBody(req, 7 * 1024 * 1024);
    const dataUrl = String(body.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      return sendJson(res, 400, { ok: false, error: 'Invalid image payload. Supported: PNG, JPG, WEBP, GIF' });
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return sendJson(res, 413, { ok: false, error: 'Image size must be under 5 MB' });
    }
    const fileName = `pg-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);
    return sendJson(res, 201, { ok: true, url: `uploads/${fileName}` });
  }

  if (urlPath === '/api/reset' && method === 'POST') {
    const seed = JSON.parse(fs.readFileSync(DEFAULT_DATA_PATH, 'utf8'));
    writePgData(seed);
    return sendJson(res, 200, { ok: true, data: seed });
  }

  return sendJson(res, 404, { ok: false, error: 'API endpoint not found' });
}

ensureDirectories();
ensureAuthStore();
syncPublicBundle(readPgData());

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname.startsWith('/api/')) {
      await handleApi(req, res, reqUrl.pathname);
      return;
    }
    serveStaticFile(reqUrl.pathname, res);
  } catch (err) {
    const status = err.statusCode || 500;
    sendJson(res, status, { ok: false, error: err.message || 'Internal server error' });
  }
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Try setting PORT=3001 (e.g. $env:PORT=3001; node server.js).`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Lokesh PG server running at http://localhost:${PORT}`);
  console.log(`Public website: http://localhost:${PORT}/index.html`);
  console.log(`Admin dashboard: http://localhost:${PORT}/dashboard.html`);
});
