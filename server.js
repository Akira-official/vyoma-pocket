require('dotenv').config();
const http = require('http');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const { WebSocketServer, WebSocket } = require('ws');
const multer = require('multer');
const crypto = require('crypto');

const db = require('./db/dbAdapter');
const { PageRenderer } = require('./lib/ssr');
const pwa = require('./lib/pwa');

// Public origin used for canonical URLs, sitemap and CORS
const SITE_ORIGIN = (process.env.CANONICAL_URL || 'https://pocket.vyomagroup.online').replace(/\/+$/, '');
const renderer = new PageRenderer();

const app = express();
const PORT = process.env.PORT || 3000;

// Global Process Error Handlers to prevent abrupt server crashes
process.on('uncaughtException', (err) => {
  console.error('⚠️ [Vyoma Server] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ [Vyoma Server] Unhandled Rejection at:', promise, 'reason:', reason);
});

// Admin Secret Session Token & Resilient Cloud Startup Guard
let ADMIN_SECRET_TOKEN = process.env.ADMIN_SECRET_TOKEN;
if (!ADMIN_SECRET_TOKEN || ADMIN_SECRET_TOKEN.trim().length === 0) {
  // Resilient fallback: Generate a secure session token so cloud deployments (Hostinger) never crash with 503
  ADMIN_SECRET_TOKEN = 'vyoma-pocket-' + crypto.randomBytes(16).toString('hex');
  console.warn('\n⚠️ [Deployment Notice]: ADMIN_SECRET_TOKEN was not set in environment or .env file.');
  console.warn('Generated a random session token for this run (admins must sign in again after restarts).');
  console.warn('For custom credentials, configure ADMIN_SECRET_TOKEN in your hosting panel or .env file.\n');
}

// Admin sessions: each sign-in gets its own random token that expires
const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const adminSessions = new Map();

function createAdminSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { user, expires: Date.now() + ADMIN_SESSION_TTL_MS });
  return token;
}

function getAdminSession(token) {
  const session = adminSessions.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) {
    adminSessions.delete(token);
    return null;
  }
  return session;
}

setInterval(() => {
  const now = Date.now();
  for (const [token, session] of adminSessions) {
    if (session.expires < now) adminSessions.delete(token);
  }
}, 60 * 60 * 1000).unref();

if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
  console.warn('⚠️ [Security] ADMIN_PASSWORD is missing or shorter than 12 characters. Set a long, unique password in your hosting panel.');
}

// Security Headers & Rate Limiting packages
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Trust reverse proxy for Hostinger / Nginx / LiteSpeed / Cloudflare
app.set('trust proxy', 1);

// Ensure upload folders exist
const UPLOAD_ROOT = path.join(__dirname, 'uploads');
const UPLOAD_APKS = path.join(UPLOAD_ROOT, 'apks');
const UPLOAD_EXES = path.join(UPLOAD_ROOT, 'exes');
const UPLOAD_IMAGES = path.join(UPLOAD_ROOT, 'images');

[UPLOAD_ROOT, UPLOAD_APKS, UPLOAD_EXES, UPLOAD_IMAGES].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Allowed file types & extensions whitelist
const ALLOWED_IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const ALLOWED_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const ALLOWED_BINARY_EXTS = ['.apk', '.exe'];

function sanitizeFilename(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const base = path.basename(originalName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 50);
  const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
  return `${base}-${uniqueSuffix}${ext}`;
}

// Multer storage config with destination sorting & sanitized filenames
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'apk' || ext === '.apk') {
      cb(null, UPLOAD_APKS);
    } else if (file.fieldname === 'exe' || ext === '.exe') {
      cb(null, UPLOAD_EXES);
    } else {
      cb(null, UPLOAD_IMAGES);
    }
  },
  filename: function (req, file, cb) {
    cb(null, sanitizeFilename(file.originalname));
  }
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (file.fieldname === 'apk' || ext === '.apk') {
    if (ext !== '.apk') return cb(new Error('Only .apk files are allowed for APK upload'), false);
    return cb(null, true);
  }
  if (file.fieldname === 'exe' || ext === '.exe') {
    if (ext !== '.exe') return cb(new Error('Only .exe files are allowed for EXE upload'), false);
    return cb(null, true);
  }
  // Otherwise must be an allowed image type
  if (!ALLOWED_IMAGE_EXTS.includes(ext) || !ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
    return cb(new Error('Invalid image file. Allowed formats: PNG, JPG, WEBP, GIF'), false);
  }
  cb(null, true);
}

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: fileFilter
});

// Magic bytes validator for uploaded files
function validateFileMagicBytes(filePath) {
  try {
    if (!fs.existsSync(filePath)) return false;
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buffer, 0, 12, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;

    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
    }
    if (ext === '.jpg' || ext === '.jpeg') {
      return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
    }
    if (ext === '.gif') {
      return buffer.toString('ascii', 0, 3) === 'GIF';
    }
    if (ext === '.webp') {
      return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    }
    if (ext === '.exe' || ext === '.apk') {
      // Must be a real Windows program / Android package, not a renamed file
      return pwa.validateUpload(filePath, ext);
    }
    return true;
  } catch (e) {
    return false;
  }
}

// Security Headers (Helmet)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com", "https://unpkg.com"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:", "https://unpkg.com", "https://cdnjs.cloudflare.com"],
      mediaSrc: ["'self'", "blob:", "data:"],
      workerSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}));

// Ask browsers not to use powerful features this site never needs
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  next();
});

// Performance & Speed Middleware
app.use(compression({
  threshold: 512,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));

// Restricted CORS: same-site pages always work; other websites get no CORS headers
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : [SITE_ORIGIN, SITE_ORIGIN.replace('://', '://www.')])
    .map(o => o.trim().replace(/\/+$/, '')).filter(Boolean)
);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate Limiters
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many login attempts. Please try again in 15 minutes.' }
});

const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Review submission limit reached. Please try again later.' }
});

const downloadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please try again later.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please slow down.' }
});

const issueLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Issue report limit reached. Please try again later.' }
});

// Admin Authorization Middleware
function requireAdmin(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const customHeader = req.headers['x-admin-token'] || '';

  let token = customHeader;
  if (!token && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Missing admin authorization token' });
  }

  // A per-login session token, or the static ADMIN_SECRET_TOKEN for scripts (only if it is long enough to be safe)
  if (getAdminSession(token)) return next();
  const a = Buffer.from(String(token));
  const b = Buffer.from(String(ADMIN_SECRET_TOKEN));
  const staticOk = ADMIN_SECRET_TOKEN.length >= 32 && a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!staticOk) {
    return res.status(403).json({ success: false, error: 'Forbidden: Invalid admin token' });
  }

  next();
}

// Server error response helper (prevent leaking file paths/stack traces)
function handleServerError(res, err, defaultMsg = 'Internal Server Error') {
  console.error('Server error:', err);
  res.status(500).json({ success: false, error: defaultMsg });
}

// --- Input Sanitization ---
// Escapes HTML special characters from user-supplied strings to prevent stored XSS.
// The API returns JSON (not HTML), but the admin dashboard renders values as innerHTML,
// so escaping at write-time is the correct defence-in-depth layer.
function sanitizeText(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// Fast Static Asset Serving with Cache Headers
const staticOptions = {
  index: false,
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (/\.(css|js)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    }
    // Unreleased web apps stay out of search results until they ship
    if (/[\\/]apps[\\/](?!invoicely[\\/])/.test(filePath)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
  }
};

app.use('/api', apiLimiter);

// One versioned JS bundle instead of 18 separate requests
app.get('/js/bundle.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', req.query.v === renderer.bundle.version
    ? 'public, max-age=31536000, immutable'
    : 'no-cache');
  res.setHeader('ETag', '"' + renderer.bundle.version + '"');
  if (req.headers['if-none-match'] === '"' + renderer.bundle.version + '"') return res.status(304).end();
  res.send(renderer.bundle.code);
});
app.get('/css/pocket.css', (req, res, next) => {
  if (req.query.v === renderer.bundle.version) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(path.join(__dirname, 'public', 'css', 'pocket.css'), { etag: true, lastModified: true, cacheControl: false });
  }
  next();
});
app.get('/js/app-shell.js', (req, res, next) => {
  if (req.query.v === renderer.bundle.version) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(path.join(__dirname, 'public', 'js', 'app-shell.js'), { etag: true, lastModified: true, cacheControl: false });
  }
  next();
});

// Old SPA entry points
app.get(['/index.html', '/home'], (req, res) => res.redirect(301, '/'));
app.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.png'));

app.get('/.well-known/assetlinks.json', (req, res) => {
  let links = [];
  try { links = JSON.parse(fs.readFileSync(path.join(__dirname, 'lib', 'assetlinks.json'), 'utf8')); } catch (e) {}
  res.type('application/json').set('Cache-Control', 'public, max-age=3600').send(JSON.stringify(links));
});

// Phone builds stay on phones, computer builds stay on computers
app.get(/^\/(?:downloads|uploads\/apks|uploads\/exes)\/[^/]+\.(apk|exe)$/i, async (req, res, next) => {
  const ext = req.params[0].toLowerCase();
  if (!pwa.wrongDevice(ext, req.headers['user-agent'])) return next();
  try {
    const apps = (await db.getAllApps()).map(pwa.publicApp);
    const owner = apps.find(a => a.binaries && (a.binaries.apkUrl === req.path || a.binaries.exeUrl === req.path));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Vary', 'User-Agent');
    return res.redirect(302, owner ? `/store/${owner.slug}?wrong-device=${ext}` : `/store?wrong-device=${ext}`);
  } catch (err) {
    return res.redirect(302, '/store');
  }
});

// Each web app gets its own manifest and offline worker, so it installs like a native app
async function findApp(slug) {
  if (!/^[a-z0-9_-]+$/i.test(slug)) return null;
  return db.getAppBySlug(slug);
}

app.get('/apps/:slug/manifest.webmanifest', async (req, res, next) => {
  try {
    const appData = await findApp(req.params.slug);
    const html = pwa.readAppHtml(req.params.slug);
    if (!appData || !html) return next();
    res.type('application/manifest+json').set('Cache-Control', 'public, max-age=3600');
    res.send(JSON.stringify(pwa.appManifest(appData, html)));
  } catch (err) {
    handleServerError(res, err, 'Error building manifest');
  }
});

app.get('/apps/:slug/sw.js', async (req, res, next) => {
  try {
    const appData = await findApp(req.params.slug);
    const html = pwa.readAppHtml(req.params.slug);
    if (!appData || !html) return next();
    res.type('application/javascript');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Service-Worker-Allowed', `/apps/${appData.slug}/`);
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' https://cdnjs.cloudflare.com https://unpkg.com https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com");
    res.send(pwa.serviceWorker(appData, html, renderer.bundle.version));
  } catch (err) {
    handleServerError(res, err, 'Error building service worker');
  }
});

app.get(['/apps/:slug/', '/apps/:slug/index.html'], async (req, res, next) => {
  try {
    const html = pwa.readAppHtml(req.params.slug);
    if (!html) return next();
    if (req.path.endsWith('/index.html')) {
      const qs = req.originalUrl.slice(req.path.length);
      return res.redirect(301, `/apps/${req.params.slug}/${qs}`);
    }
    const appData = await findApp(req.params.slug);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (!appData || (appData.status || 'available') !== 'available') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(appData ? pwa.injectAppHtml(html, appData, renderer.bundle.version) : html);
  } catch (err) {
    next(err);
  }
});

app.use(express.static(path.join(__dirname, 'public'), staticOptions));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  ...staticOptions,
  setHeaders: (res, filePath) => {
    res.setHeader('Cache-Control', /\.(apk|exe)$/i.test(filePath) ? 'private, no-store' : 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
  }
}));
app.use('/apps', express.static(path.join(__dirname, 'public', 'apps'), { ...staticOptions, index: 'index.html' }));
// Native builds (builds/ folder, never public): served only by the app, never cached by the CDN,
// so the phone/computer check above runs on every download
app.get('/downloads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const filePath = pwa.localPath('/downloads/' + filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: 'Download package not found' });
  }
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'User-Agent');
  if (filename.endsWith('.apk')) res.type('application/vnd.android.package-archive');
  res.download(filePath, filename.endsWith('.exe') ? 'Invoicely-Setup.exe' : filename);
});

// Create HTTP server & WebSocket server
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// Active WebSocket Clients Set
const clients = new Set();

function broadcast(type, payload) {
  const message = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

function broadcastActiveUsers() {
  broadcast('ACTIVE_USERS', { count: Math.max(1, clients.size) });
}

wss.on('connection', async (ws, req) => {
  ws.isAlive = true;
  clients.add(ws);

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  try {
    const stats = await db.getStats();
    ws.send(JSON.stringify({
      type: 'CONNECTED',
      payload: {
        message: 'Connected to Vyoma Pocket Cloud & WebSocket Server ⚡',
        stats: stats,
        activeUsers: Math.max(1, clients.size)
      }
    }));
  } catch (e) {
    ws.send(JSON.stringify({
      type: 'CONNECTED',
      payload: {
        message: 'Connected to Vyoma Pocket WebSocket Server ⚡',
        activeUsers: Math.max(1, clients.size)
      }
    }));
  }

  broadcastActiveUsers();

  ws.on('message', (message) => {
    try {
      if (typeof message !== 'string' && !Buffer.isBuffer(message)) return;
      if (message.length > 4096) return; // Prevent memory exhaustion / large message DoS
      const data = JSON.parse(message.toString());
      if (data && data.type === 'PING') {
        ws.send(JSON.stringify({ type: 'PONG' }));
      }
    } catch (err) {
      // Ignore malformed JSON payloads safely
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    broadcastActiveUsers();
  });

  ws.on('error', () => {
    clients.delete(ws);
  });
});

// WebSocket Heartbeat Interval (Every 25 seconds)
const pingInterval = setInterval(() => {
  for (const ws of clients) {
    if (ws.isAlive === false) {
      clients.delete(ws);
      ws.terminate();
    } else {
      ws.isAlive = false;
      ws.ping();
    }
  }
}, 25000);

wss.on('close', () => {
  clearInterval(pingInterval);
});

function parseUrlList(value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch (e) { list = [list]; }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter(u => typeof u === 'string')
    .map(u => u.trim())
    .filter(u => /^\/(?!\/)[\w\-./%]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u))
    .slice(0, 12);
}

// Helper to inspect all uploaded files in a request for signature validation
function checkUploadedFiles(files) {
  if (!files) return null;
  const allFiles = Array.isArray(files) ? files : Object.values(files).flat();
  for (const f of allFiles) {
    if (f && f.path) {
      if (!validateFileMagicBytes(f.path)) {
        allFiles.forEach(fileToClean => {
          try {
            if (fileToClean && fileToClean.path && fs.existsSync(fileToClean.path)) {
              fs.unlinkSync(fileToClean.path);
            }
          } catch (e) {}
        });
        return f.originalname;
      }
    }
  }
  return null;
}

// --- ADMIN AUTH & CONTROL ENDPOINTS ---

// POST /api/admin/login (Rate limited)
app.post('/api/admin/logout', (req, res) => {
  const token = req.headers['x-admin-token'] || (req.headers['authorization'] || '').replace(/^Bearer\s+/, '');
  if (token) adminSessions.delete(token);
  res.json({ success: true });
});

app.post('/api/admin/login', loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password required' });
    }
    const authUser = await db.authenticateAdmin(username, password);
    if (authUser) {
      return res.json({
        success: true,
        token: createAdminSession(authUser),
        user: authUser
      });
    }
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid credentials' });
  } catch (err) {
    handleServerError(res, err, 'Authentication service error');
  }
});

// GET /api/admin/verify (Strict server-validated session checkpoint)
app.get('/api/admin/verify', requireAdmin, (req, res) => {
  const token = req.headers['x-admin-token'] || (req.headers['authorization'] || '').replace(/^Bearer\s+/, '');
  const session = getAdminSession(token);
  res.json({
    success: true,
    authenticated: true,
    user: session ? session.user : { email: 'admin@vyomagroup.online', role: 'superadmin' },
    message: 'Admin session is active and verified',
    timestamp: new Date().toISOString()
  });
});

// GET /api/admin/reviews (Protected)
app.get('/api/admin/reviews', requireAdmin, async (req, res) => {
  try {
    const reviews = await db.getAllReviews();
    res.json({ success: true, data: reviews });
  } catch (err) {
    handleServerError(res, err, 'Error retrieving reviews');
  }
});

// DELETE /api/admin/reviews/:id (Protected)
app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteReview(req.params.id);
    broadcast('STATS_UPDATED', await db.getStats());
    res.json({ success: true, data: deleted });
  } catch (err) {
    handleServerError(res, err, 'Error deleting review');
  }
});

// GET /api/admin/issues (Protected)
app.get('/api/admin/issues', requireAdmin, async (req, res) => {
  try {
    const issues = await db.getAllIssueReports();
    res.json({ success: true, data: issues });
  } catch (err) {
    handleServerError(res, err, 'Error retrieving issues');
  }
});

// DELETE /api/admin/issues/:id (Protected)
app.delete('/api/admin/issues/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteIssueReport(req.params.id);
    broadcast('STATS_UPDATED', await db.getStats());
    res.json({ success: true, data: deleted });
  } catch (err) {
    handleServerError(res, err, 'Error deleting issue report');
  }
});

// --- REST API APP ENDPOINTS ---

// GET /api/apps (Public catalog)
app.get('/api/apps', async (req, res) => {
  try {
    const { category, query, sort } = req.query;
    const apps = (await db.getAllApps({ category, query, sort })).map(pwa.publicApp);
    res.json({ success: true, count: apps.length, data: apps });
  } catch (err) {
    handleServerError(res, err, 'Error fetching apps catalog');
  }
});

// GET /api/apps/:slug (Public app detail)
app.get('/api/apps/:slug', async (req, res) => {
  try {
    const appData = await db.getAppBySlug(req.params.slug);
    if (!appData) {
      return res.status(404).json({ success: false, error: 'App not found' });
    }
    res.json({ success: true, data: pwa.publicApp(appData) });
  } catch (err) {
    handleServerError(res, err, 'Error fetching app details');
  }
});

// POST /api/apps (Create new app - Protected)
app.post('/api/apps', requireAdmin, upload.fields([
  { name: 'icon', maxCount: 1 },
  { name: 'featureGraphic', maxCount: 1 },
  { name: 'apk', maxCount: 1 },
  { name: 'exe', maxCount: 1 },
  { name: 'screenshots', maxCount: 12 }
]), async (req, res) => {
  try {
    const files = req.files || {};
    const invalidFile = checkUploadedFiles(files);
    if (invalidFile) {
      return res.status(400).json({ success: false, error: `Invalid file signature for ${invalidFile}` });
    }

    const body = req.body;
    let iconUrl = body.iconUrl || '/assets/icons/invoicely.png';
    if (files.icon && files.icon[0]) {
      iconUrl = '/uploads/images/' + files.icon[0].filename;
    }

    let featureGraphicUrl = body.featureGraphicUrl || iconUrl;
    if (files.featureGraphic && files.featureGraphic[0]) {
      featureGraphicUrl = '/uploads/images/' + files.featureGraphic[0].filename;
    }

    let apkUrl = body.apkUrl || '';
    if (files.apk && files.apk[0]) {
      apkUrl = '/uploads/apks/' + files.apk[0].filename;
    }

    let exeUrl = body.exeUrl || '';
    if (files.exe && files.exe[0]) {
      exeUrl = '/uploads/exes/' + files.exe[0].filename;
    }

    let screenshotUrls = parseUrlList(body.screenshotUrls || body.screenshots);
    if (files.screenshots && files.screenshots.length) {
      screenshotUrls = screenshotUrls.concat(files.screenshots.map(f => '/uploads/images/' + f.filename)).slice(0, 12);
    }

    const appData = {
      name: sanitizeText(body.name),
      slug: (body.slug || '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase(),
      shortDescription: sanitizeText(body.shortDescription),
      description: sanitizeText(body.description),
      category: sanitizeText(body.category) || 'Productivity',
      kind: ['app', 'software', 'web'].includes(body.kind) ? body.kind : 'app',
      size: sanitizeText(String(body.size || '').slice(0, 20)),
      tags: body.tags ? (Array.isArray(body.tags) ? body.tags.map(sanitizeText) : body.tags.split(',').map(s=>sanitizeText(s.trim())).filter(Boolean)) : [],
      version: body.version || '1.0.0',
      versionCode: parseInt(body.versionCode, 10) || 1,
      changelog: sanitizeText(body.changelog) || '',
      contentRating: body.contentRating || 'Everyone (3+)',
      containsAds: body.containsAds === 'true' || body.containsAds === true,
      developer: sanitizeText(body.developer) || 'Vyoma Group',
      status: body.status || 'available',
      rating: parseFloat(body.rating) || 5.0,
      trendingScore: parseInt(body.trendingScore, 10) || 85,
      icon: iconUrl,
      featureGraphic: featureGraphicUrl,
      screenshots: screenshotUrls,
      legal: {
        privacyPolicyUrl: body.privacyPolicyUrl || '',
        termsOfServiceUrl: body.termsOfServiceUrl || '',
        supportEmail: body.supportEmail || 'support@vyomagroup.online',
        supportUrl: body.supportUrl || '',
        githubUrl: body.githubUrl || ''
      },
      graphics: {
        icon: iconUrl,
        featureGraphic: featureGraphicUrl,
        screenshots: screenshotUrls
      },
      platforms: {
        web: body.webStatus || (body.webUrl ? 'available' : 'coming-soon'),
        android: body.androidStatus || (apkUrl ? 'available' : 'coming-soon'),
        windows: body.windowsStatus || (exeUrl ? 'available' : 'coming-soon'),
        macos: body.macosStatus || 'coming-soon',
        linux: body.linuxStatus || 'coming-soon'
      },
      binaries: {
        exeUrl: exeUrl,
        apkUrl: apkUrl,
        webUrl: body.webUrl || '',
        macosUrl: body.macosUrl || '',
        linuxUrl: body.linuxUrl || ''
      }
    };

    const created = await db.createApp(appData);
    broadcast('APP_CREATED', pwa.publicApp(created));
    const updatedStats = await db.getStats();
    broadcast('STATS_UPDATED', updatedStats);

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// PUT /api/apps/:slug (Update existing app - Protected)
app.put('/api/apps/:slug', requireAdmin, upload.fields([
  { name: 'icon', maxCount: 1 },
  { name: 'featureGraphic', maxCount: 1 },
  { name: 'apk', maxCount: 1 },
  { name: 'exe', maxCount: 1 },
  { name: 'screenshots', maxCount: 12 }
]), async (req, res) => {
  try {
    const files = req.files || {};
    const invalidFile = checkUploadedFiles(files);
    if (invalidFile) {
      return res.status(400).json({ success: false, error: `Invalid file signature for ${invalidFile}` });
    }

    const body = req.body;
    const updates = { ...body };
    delete updates.screenshotUrls;
    delete updates.isEditing;
    delete updates.originalSlug;
    if (updates.kind !== undefined && !['app', 'software', 'web'].includes(updates.kind)) delete updates.kind;
    if (updates.size !== undefined) updates.size = sanitizeText(String(updates.size).slice(0, 20));
    if (updates.name) updates.name = sanitizeText(updates.name);
    if (updates.shortDescription) updates.shortDescription = sanitizeText(updates.shortDescription);
    if (updates.description) updates.description = sanitizeText(updates.description);
    if (updates.changelog) updates.changelog = sanitizeText(updates.changelog);

    if (files.icon && files.icon[0]) {
      updates.icon = '/uploads/images/' + files.icon[0].filename;
    }
    if (files.featureGraphic && files.featureGraphic[0]) {
      updates.featureGraphic = '/uploads/images/' + files.featureGraphic[0].filename;
    }
    if (files.apk && files.apk[0]) {
      if (!updates.binaries) updates.binaries = {};
      updates.binaries.apkUrl = '/uploads/apks/' + files.apk[0].filename;
    }
    if (files.exe && files.exe[0]) {
      if (!updates.binaries) updates.binaries = {};
      updates.binaries.exeUrl = '/uploads/exes/' + files.exe[0].filename;
    }
    if (body.screenshotUrls !== undefined || body.screenshots !== undefined || (files.screenshots && files.screenshots.length)) {
      let shots = parseUrlList(body.screenshotUrls || body.screenshots);
      if (files.screenshots && files.screenshots.length) {
        shots = shots.concat(files.screenshots.map(f => '/uploads/images/' + f.filename));
      }
      updates.screenshots = shots.slice(0, 12);
    }
    if (body.tags && typeof body.tags === 'string') {
      updates.tags = body.tags.split(',').map(s=>sanitizeText(s.trim())).filter(Boolean);
    }

    const updated = await db.updateApp(req.params.slug, updates);
    broadcast('APP_UPDATED', pwa.publicApp(updated));
    const updatedStats = await db.getStats();
    broadcast('STATS_UPDATED', updatedStats);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/apps/:slug (Protected)
app.delete('/api/apps/:slug', requireAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteApp(req.params.slug);
    broadcast('APP_DELETED', { slug: req.params.slug });
    const updatedStats = await db.getStats();
    broadcast('STATS_UPDATED', updatedStats);
    res.json({ success: true, data: deleted });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/apps/:slug/download (Increment download counter)
app.post('/api/apps/:slug/download', downloadLimiter, async (req, res) => {
  try {
    const updated = await db.incrementDownloads(req.params.slug);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'App not found' });
    }
    broadcast('DOWNLOAD_INCREMENTED', {
      slug: updated.slug,
      name: updated.name,
      downloadCount: updated.downloadCount,
      downloads: updated.downloads,
      trendingScore: updated.trendingScore
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    handleServerError(res, err, 'Error recording install');
  }
});

// POST /api/apps/:slug/reviews (Add review - Rate limited)
app.post('/api/apps/:slug/reviews', reviewLimiter, async (req, res) => {
  try {
    const ratingVal = parseInt(req.body.rating, 10);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ success: false, error: 'Rating must be an integer between 1 and 5' });
    }
    const sanitizedBody = {
      ...req.body,
      author: sanitizeText(req.body.author),
      comment: sanitizeText(req.body.comment),
      rating: ratingVal
    };
    if (!req.body.comment || String(req.body.comment).trim().length < 3) {
      return res.status(400).json({ success: false, error: 'Please write a few words about the app' });
    }
    const result = await db.addReview(req.params.slug, sanitizedBody);
    broadcast('REVIEW_ADDED', {
      slug: req.params.slug,
      app: result.app,
      review: result.review
    });
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/report-issue (Submit bug report - Rate limited)
app.post('/api/report-issue', issueLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim();
    const description = String(req.body.description || '').trim();
    if (!String(req.body.name || '').trim() || !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || description.length < 5) {
      return res.status(400).json({ success: false, error: 'Please add your name, a valid email and a short description.' });
    }
    req.body.description = description.slice(0, 3000);
    const sanitizedBody = {
      ...req.body,
      name: sanitizeText(req.body.name),
      email: sanitizeText(req.body.email),
      app: sanitizeText(req.body.app),
      description: sanitizeText(req.body.description),
      system: sanitizeText(req.body.system)
    };
    const report = await db.saveIssueReport(sanitizedBody);
    broadcast('ISSUE_REPORTED', report);
    const updatedStats = await db.getStats();
    broadcast('STATS_UPDATED', updatedStats);
    res.status(201).json({ success: true, data: report });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// --- BLOG / JOURNAL CMS ENDPOINTS ---

// GET /api/blogs (Public)
app.get('/api/blogs', async (req, res) => {
  try {
    const blogs = await db.getAllBlogs();
    res.json({ success: true, data: blogs });
  } catch (err) {
    handleServerError(res, err, 'Error retrieving blog articles');
  }
});

// GET /api/blogs/:slug (Public)
app.get('/api/blogs/:slug', async (req, res) => {
  try {
    const blog = await db.getBlogBySlug(req.params.slug);
    if (!blog) {
      return res.status(404).json({ success: false, error: 'Article not found' });
    }
    res.json({ success: true, data: blog });
  } catch (err) {
    handleServerError(res, err, 'Error retrieving article');
  }
});

// POST /api/blogs (Create new blog article - Protected)
app.post('/api/blogs', requireAdmin, upload.fields([
  { name: 'cover', maxCount: 1 }
]), async (req, res) => {
  try {
    const files = req.files || {};
    const invalidFile = checkUploadedFiles(files);
    if (invalidFile) {
      return res.status(400).json({ success: false, error: `Invalid file signature for ${invalidFile}` });
    }

    const body = req.body || {};
    let coverUrl = body.coverUrl || body.coverImage || '';

    if (files.cover && files.cover[0]) {
      coverUrl = '/uploads/images/' + files.cover[0].filename;
    }

    const blogData = {
      title: sanitizeText(body.title),
      slug: (body.slug || '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase(),
      author: sanitizeText(body.author) || 'Vyoma Editorial Team',
      category: sanitizeText(body.category) || 'Engineering',
      readTime: sanitizeText(body.readTime) || '4 min read',
      summary: sanitizeText(body.summary),
      content: sanitizeText(body.content),
      coverImage: coverUrl
    };

    const created = await db.createBlog(blogData);
    broadcast('BLOG_CREATED', created);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// PUT /api/blogs/:slug (Update existing blog article - Protected)
app.put('/api/blogs/:slug', requireAdmin, upload.fields([
  { name: 'cover', maxCount: 1 }
]), async (req, res) => {
  try {
    const files = req.files || {};
    const invalidFile = checkUploadedFiles(files);
    if (invalidFile) {
      return res.status(400).json({ success: false, error: `Invalid file signature for ${invalidFile}` });
    }

    const body = req.body || {};
    const updates = { ...body };
    if (updates.title) updates.title = sanitizeText(updates.title);
    if (updates.author) updates.author = sanitizeText(updates.author);
    if (updates.category) updates.category = sanitizeText(updates.category);
    if (updates.summary) updates.summary = sanitizeText(updates.summary);
    if (updates.content) updates.content = sanitizeText(updates.content);

    if (files.cover && files.cover[0]) {
      updates.coverImage = '/uploads/images/' + files.cover[0].filename;
    } else if (body.coverUrl) {
      updates.coverImage = body.coverUrl;
    }

    const updated = await db.updateBlog(req.params.slug, updates);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Article not found' });
    }
    broadcast('BLOG_UPDATED', updated);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/blogs/:slug (Delete blog article - Protected)
app.delete('/api/blogs/:slug', requireAdmin, async (req, res) => {
  try {
    const deleted = await db.deleteBlog(req.params.slug);
    broadcast('BLOG_DELETED', { slug: req.params.slug });
    res.json({ success: true, data: deleted });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/health (System Health & Cloud Diagnostics Endpoint)
app.get('/api/health', async (req, res) => {
  try {
    const stats = await db.getStats();
    const uptimeSec = Math.floor(process.uptime());
    const mem = process.memoryUsage();

    res.json({
      success: true,
      status: 'operational',
      timestamp: new Date().toISOString(),
      server: {
        uptimeSeconds: uptimeSec,
        memoryMB: Math.round(mem.rss / 1024 / 1024),
        activeWsClients: clients.size
      },
      storage: {
        status: db.isSupabaseActive ? 'cloud-sync' : 'local'
      },
      catalog: {
        totalApps: stats.totalApps,
        totalDownloads: stats.totalDownloads,
        totalReviews: stats.totalReviews,
        totalIssues: stats.totalIssues,
        totalBlogs: (await db.getAllBlogs()).length
      }
    });
  } catch (err) {
    handleServerError(res, err, 'Error reading system diagnostics');
  }
});

// GET /api/stats (Public metrics & stats)
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await db.getStats();
    stats.totalBlogs = (await db.getAllBlogs()).length;
    res.json({ success: true, data: stats });
  } catch (err) {
    handleServerError(res, err, 'Error fetching stats');
  }
});

// POST /api/upload (Generic file uploader helper - Protected)
app.post('/api/upload', requireAdmin, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }
    if (!validateFileMagicBytes(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
      return res.status(400).json({ success: false, error: 'Invalid file signature / magic bytes' });
    }
    const relPath = '/uploads/' + (req.file.destination.endsWith('apks') ? 'apks/' : req.file.destination.endsWith('exes') ? 'exes/' : 'images/') + req.file.filename;
    res.json({ success: true, url: relPath, filename: req.file.filename });
  } catch (err) {
    handleServerError(res, err, 'Error uploading file');
  }
});

// --- SEO: robots, sitemap, manifest ---
function xmlEscape(str) {
  return String(str).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=86400').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /uploads/apks/',
    'Disallow: /uploads/exes/',
    'Disallow: /store?q=',
    '',
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    ''
  ].join('\n'));
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const apps = (await db.getAllApps()).filter(a => (a.status || 'available') === 'available');
    const blogs = await db.getAllBlogs();
    const newest = [...apps.map(a => a.updatedAt), ...blogs.map(b => b.updatedAt || b.date)].filter(Boolean).sort().pop();
    const day = d => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);
    const urls = [
      { loc: '/', lastmod: newest, priority: '1.0', changefreq: 'weekly', images: ['/assets/images/og-pocket.jpg', '/assets/icons/pwa/pocket-512.png'], title: 'Vyoma Pocket' },
      { loc: '/store', lastmod: newest, priority: '0.9', changefreq: 'weekly' }
    ];
    apps.forEach(a => urls.push({
      loc: '/store/' + a.slug, lastmod: a.updatedAt, priority: '0.9', changefreq: 'weekly',
      images: [a.featureGraphic, a.icon, ...(a.screenshots || [])].filter(u => typeof u === 'string' && u.startsWith('/')),
      title: renderer.splitName(a.name).title
    }));
    if (apps.some(a => a.binaries && a.binaries.webUrl === '/apps/invoicely/')) {
      urls.push({ loc: '/apps/invoicely/', lastmod: newest, priority: '0.8', changefreq: 'monthly' });
    }
    if (blogs.length) {
      urls.push({ loc: '/blog', lastmod: newest, priority: '0.6', changefreq: 'weekly' });
      blogs.forEach(b => urls.push({ loc: '/blog/' + b.slug, lastmod: b.updatedAt || b.date, priority: '0.6', changefreq: 'monthly' }));
    }
    urls.push({ loc: '/report-issue', priority: '0.3', changefreq: 'yearly' });

    const body = urls.map(u =>
      `  <url>\n    <loc>${xmlEscape(SITE_ORIGIN + u.loc)}</loc>\n` +
      (u.lastmod ? `    <lastmod>${day(u.lastmod)}</lastmod>\n` : '') +
      `    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n` +
      (u.images || []).map(img => `    <image:image><image:loc>${xmlEscape(SITE_ORIGIN + img)}</image:loc>${u.title ? `<image:title>${xmlEscape(u.title)}</image:title>` : ''}</image:image>\n`).join('') +
      '  </url>'
    ).join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
      body + '\n</urlset>\n'
    );
  } catch (err) {
    handleServerError(res, err, 'Error building sitemap');
  }
});

app.get('/manifest.webmanifest', (req, res) => {
  res.type('application/manifest+json').set('Cache-Control', 'public, max-age=86400').send(JSON.stringify(pwa.pocketManifest()));
});

// Unknown API routes return JSON, never the HTML page
app.all('/api/*', (req, res) => res.status(404).json({ success: false, error: 'Not found' }));

// --- Pages: server-rendered HTML with per-page SEO ---
app.get('*', async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let pathname = req.path;
  // Requests for missing files (e.g. /favicon.ico, /foo.png) get a plain 404
  if (/\.[a-z0-9]{2,5}$/i.test(pathname)) return res.status(404).type('text/plain').send('Not found');
  // One canonical form per page: no trailing slash, lowercase
  if (pathname.length > 1 && pathname.endsWith('/') && !/^\/(apps|downloads|uploads|assets)\//.test(pathname)) {
    const qs = req.originalUrl.slice(req.path.length);
    return res.redirect(301, pathname.replace(/\/+$/, '') + qs);
  }
  if (pathname !== pathname.toLowerCase() && /^\/(store|blog)(\/|$)/i.test(pathname)) {
    return res.redirect(301, pathname.toLowerCase());
  }
  try {
    const [apps, blogs, stats] = await Promise.all([db.getAllApps(), db.getAllBlogs(), db.getStats()]);
    const page = renderer.render(pathname, req.query, { apps: apps.map(pwa.publicApp), blogs, stats }, req.headers['user-agent']);
    res.status(page.status);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vary', 'User-Agent');
    if (pathname === '/admin') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.send(page.html);
  } catch (err) {
    console.error('Page render error:', err);
    res.status(500).sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// Last-resort error handler: no stack traces or file paths to visitors
app.use((err, req, res, next) => {
  if (err && (err instanceof multer.MulterError || /file/i.test(err.message || ''))) {
    return res.status(400).json({ success: false, error: err.message });
  }
  console.error('Unhandled request error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ success: false, error: 'Internal Server Error' });
});

// Server and WebSocket Error Handlers
server.on('error', (err) => {
  console.error('⚠️ [Server Error]:', err.message);
});

wss.on('error', (err) => {
  console.error('⚠️ [WebSocket Error]:', err.message);
});

// Start listening (0.0.0.0 binds to all network interfaces for Hostinger / cloud proxies)
server.listen(PORT, '0.0.0.0', () => {
  const supabaseStatus = db.isSupabaseActive
    ? '🔌 Supabase Cloud Backend: Connected'
    : '📦 Supabase Cloud Backend: Local-only mode (SUPABASE_URL/SUPABASE_ANON_KEY not configured)';
  console.log(`====================================================`);
  console.log(`🚀 Vyoma Pocket Server running at: http://0.0.0.0:${PORT}`);
  console.log(`⚡ WebSocket Server ready at: ws://0.0.0.0:${PORT}/ws`);
  console.log(supabaseStatus);
  console.log(`🔐 Admin Security: Protected & Enforced`);
  console.log(`====================================================`);
});

module.exports = server;
