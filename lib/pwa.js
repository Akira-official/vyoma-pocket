/**
 * Install support for Vyoma Pocket web apps:
 *  - checks that .apk / .exe files are real builds (the old ones were renamed HTML stubs)
 *  - per-app web app manifest + offline service worker, so every app installs
 *    on Android, iPhone, Windows, Mac and Linux from the browser
 *  - injects the manifest and the install helper into /apps/<slug>/ pages
 *  - keeps phone builds on phones and computer builds on computers
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC = path.join(__dirname, '..', 'public');
const UPLOADS = path.join(__dirname, '..', 'uploads');
// Native builds live outside public/: Hostinger serves public/ straight from its CDN,
// which would skip the phone/computer check. Only the app hands these out.
const BUILDS = path.join(__dirname, '..', 'builds');
const PWA_ICONS = path.join(PUBLIC, 'assets', 'icons', 'pwa');

// ---------- Files ----------
function localPath(urlPath) {
  if (typeof urlPath !== 'string' || !urlPath.startsWith('/') || urlPath.startsWith('//')) return null;
  let clean;
  try { clean = decodeURIComponent(urlPath.split(/[?#]/)[0]); } catch (e) { return null; }
  let base = PUBLIC;
  let rel = clean.slice(1);
  if (clean.startsWith('/uploads/')) { base = UPLOADS; rel = clean.slice('/uploads/'.length); }
  else if (clean.startsWith('/downloads/')) { base = BUILDS; rel = clean.slice('/downloads/'.length); }
  const full = path.resolve(base, rel);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

function readSlice(file, start, length) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(length);
    const n = fs.readSync(fd, buf, 0, length, start);
    return buf.subarray(0, n);
  } finally {
    fs.closeSync(fd);
  }
}

const checkCache = new Map();

/**
 * True when the file is a real Android package / Windows program.
 * External https links are trusted (they are typed in by an admin).
 */
function isRealBuild(urlPath, kind) {
  if (!urlPath) return false;
  if (/^https:\/\//i.test(urlPath)) return true;
  const file = localPath(urlPath);
  if (!file) return false;
  let stat;
  try { stat = fs.statSync(file); } catch (e) { return false; }
  if (!stat.isFile()) return false;
  const key = file + ':' + stat.size + ':' + stat.mtimeMs;
  if (checkCache.has(key)) return checkCache.get(key);
  let ok = false;
  try { ok = checkBuildFile(file, stat.size, kind); } catch (e) { ok = false; }
  checkCache.set(key, ok);
  return ok;
}

function checkBuildFile(file, size, kind) {
  const head = readSlice(file, 0, Math.min(size, 256 * 1024));
  const tail = size > 256 * 1024 ? readSlice(file, Math.max(0, size - 256 * 1024), 256 * 1024) : head;
  const text = head.toString('latin1') + tail.toString('latin1');
  if (kind === 'apk') {
    // A real APK is a zip whose directory lists AndroidManifest.xml and classes/resources
    return head[0] === 0x50 && head[1] === 0x4B && text.includes('AndroidManifest.xml') && size > 20 * 1024 && !/<!DOCTYPE html/i.test(text);
  }
  if (kind === 'exe') {
    // A real program has an MZ/PE header and is not the old store launcher with HTML glued on
    if (!(head[0] === 0x4D && head[1] === 0x5A)) return false;
    if (text.includes('VYOMA_APP_PAYLOAD') || /<!DOCTYPE html/i.test(text)) return false;
    if (text.includes('VyomaPocket.exe') && size < 512 * 1024) return false;
    return size > 64 * 1024;
  }
  return false;
}

/** Validate a freshly uploaded build before it is accepted. */
function validateUpload(file, ext) {
  try {
    const size = fs.statSync(file).size;
    return checkBuildFile(file, size, ext === '.apk' ? 'apk' : 'exe');
  } catch (e) {
    return false;
  }
}

/** The app as visitors see it: builds that are missing or fake are dropped. */
function fileSize(urlPath) {
  const file = localPath(urlPath);
  try {
    const bytes = fs.statSync(file).size;
    return bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  } catch (e) {
    return '';
  }
}

function publicApp(app) {
  if (!app) return app;
  const b = { ...(app.binaries || {}) };
  if (b.apkUrl && !isRealBuild(b.apkUrl, 'apk')) b.apkUrl = '';
  if (b.exeUrl && !isRealBuild(b.exeUrl, 'exe')) b.exeUrl = '';
  // Official builds shipped with the site: /downloads/<slug>.apk and /downloads/<slug>-setup.exe
  if (!b.apkUrl && isRealBuild(`/downloads/${app.slug}.apk`, 'apk')) b.apkUrl = `/downloads/${app.slug}.apk`;
  if (!b.exeUrl && isRealBuild(`/downloads/${app.slug}-setup.exe`, 'exe')) b.exeUrl = `/downloads/${app.slug}-setup.exe`;
  b.apkSize = b.apkUrl && b.apkUrl.startsWith('/') ? fileSize(b.apkUrl) : '';
  b.exeSize = b.exeUrl && b.exeUrl.startsWith('/') ? fileSize(b.exeUrl) : '';
  const platforms = { ...(app.platforms || {}) };
  const live = (app.status || 'available') === 'available';
  const web = !!(b.webUrl || live);
  // Every device can install the web app; native builds only where they really exist
  if (live && web) {
    platforms.web = 'available';
    platforms.android = 'available';
    platforms.ios = 'available';
    platforms.windows = 'available';
    platforms.macos = 'available';
    platforms.linux = 'available';
  }
  return { ...app, binaries: b, platforms };
}

// ---------- Image sizes (PNG / JPEG / WebP / GIF headers) ----------
const sizeCache = new Map();
function imageSize(urlPath) {
  const file = localPath(urlPath);
  if (!file) return null;
  if (sizeCache.has(file)) return sizeCache.get(file);
  let out = null;
  try {
    const b = readSlice(file, 0, 256 * 1024);
    if (b[0] === 0x89 && b[1] === 0x50) out = { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: 'image/png' };
    else if (b[0] === 0xFF && b[1] === 0xD8) {
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xFF) { i++; continue; }
        const marker = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
          out = { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), type: 'image/jpeg' };
          break;
        }
        i += 2 + len;
      }
    } else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = b.toString('ascii', 12, 16);
      if (chunk === 'VP8X') out = { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), type: 'image/webp' };
      else if (chunk === 'VP8 ') out = { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, type: 'image/webp' };
      else if (chunk === 'VP8L') { const n = b.readUInt32LE(21); out = { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1, type: 'image/webp' }; }
    } else if (b.toString('ascii', 0, 3) === 'GIF') out = { w: b.readUInt16LE(6), h: b.readUInt16LE(8), type: 'image/gif' };
  } catch (e) { out = null; }
  sizeCache.set(file, out);
  return out;
}

function exists(file) {
  try { return fs.statSync(file).isFile(); } catch (e) { return false; }
}

function titleOf(app) {
  const n = String(app.name || app.slug).replace(/&amp;/g, '&');
  return n.split(/\s+[—–-]\s+/)[0].trim() || app.slug;
}

function iconsFor(app) {
  const slug = app.slug;
  const icons = [];
  if (exists(path.join(PWA_ICONS, slug + '-192.png'))) icons.push({ src: `/assets/icons/pwa/${slug}-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' });
  if (exists(path.join(PWA_ICONS, slug + '-512.png'))) icons.push({ src: `/assets/icons/pwa/${slug}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' });
  if (exists(path.join(PWA_ICONS, slug + '-maskable-512.png'))) icons.push({ src: `/assets/icons/pwa/${slug}-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' });
  if (!icons.length && app.icon) {
    const s = imageSize(app.icon);
    if (s) icons.push({ src: app.icon, sizes: `${s.w}x${s.h}`, type: s.type, purpose: 'any' });
  }
  if (!icons.length) {
    icons.push({ src: '/assets/icons/pwa/pocket-192.png?v=2', sizes: '192x192', type: 'image/png', purpose: 'any' });
    icons.push({ src: '/assets/icons/pwa/pocket-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' });
  }
  return icons;
}

function appleIconFor(app) {
  if (exists(path.join(PWA_ICONS, app.slug + '-apple-180.png'))) return `/assets/icons/pwa/${app.slug}-apple-180.png`;
  const icons = iconsFor(app);
  return icons[0].src;
}

// Colours the installed window and splash screen use, read from the app itself when possible
function appColors(html) {
  const theme = (html.match(/<meta[^>]+name=["']theme-color["'][^>]*content=["'](#[0-9a-f]{3,8})["']/i) || [])[1];
  const bg = (html.match(/--bg:\s*(#[0-9a-f]{3,8})/i) || [])[1];
  return { theme: theme || bg || '#FAF8F5', background: bg || '#FAF8F5' };
}

function screenshotsFor(app) {
  const list = [];
  (app.screenshots || []).slice(0, 6).forEach(src => {
    const s = imageSize(src);
    if (s) list.push({ src, sizes: `${s.w}x${s.h}`, type: s.type, form_factor: s.w > s.h ? 'wide' : 'narrow' });
  });
  const feature = app.featureGraphic || (app.graphics && app.graphics.featureGraphic);
  const fs2 = feature && imageSize(feature);
  if (fs2 && fs2.w > fs2.h) list.push({ src: feature, sizes: `${fs2.w}x${fs2.h}`, type: fs2.type, form_factor: 'wide' });
  return list;
}

function appManifest(app, html) {
  const title = titleOf(app);
  const colors = appColors(html || '');
  const scope = `/apps/${app.slug}/`;
  const desc = String(app.shortDescription || app.description || '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').slice(0, 300);
  return {
    id: scope,
    name: title,
    short_name: title.length <= 12 ? title : title.split(/\s+/)[0].slice(0, 12),
    description: desc,
    lang: 'en-IN',
    dir: 'ltr',
    start_url: scope + '?source=installed',
    scope,
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: colors.background,
    theme_color: colors.theme,
    categories: [String(app.category || 'productivity').toLowerCase(), 'utilities'],
    icons: iconsFor(app),
    screenshots: screenshotsFor(app),
    prefer_related_applications: false
  };
}

function pocketManifest() {
  return {
    id: '/',
    name: 'Vyoma Pocket',
    short_name: 'Pocket',
    description: 'Free, private micro apps by Vyoma Group, including an offline GST invoice generator.',
    lang: 'en-IN',
    start_url: '/?source=installed',
    scope: '/',
    display: 'standalone',
    background_color: '#FAF8F5',
    theme_color: '#FAF8F5',
    categories: ['productivity', 'business', 'utilities'],
    icons: [
      { src: '/assets/icons/pwa/pocket-192.png?v=2', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/icons/pwa/pocket-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/assets/icons/pwa/pocket-maskable-512.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    shortcuts: [
      { name: 'Store', url: '/store', icons: [{ src: '/assets/icons/pwa/pocket-192.png?v=2', sizes: '192x192' }] },
      { name: 'Invoicely', url: '/apps/invoicely/', icons: [{ src: '/assets/icons/pwa/invoicely-192.png', sizes: '192x192' }] }
    ]
  };
}

// ---------- App pages ----------
const htmlCache = new Map();
function appIndexFile(slug) {
  if (!/^[a-z0-9_-]+$/i.test(slug)) return null;
  const file = path.join(PUBLIC, 'apps', slug, 'index.html');
  return exists(file) ? file : null;
}

function readAppHtml(slug) {
  const file = appIndexFile(slug);
  if (!file) return null;
  const mtime = fs.statSync(file).mtimeMs;
  const hit = htmlCache.get(file);
  if (hit && hit.mtime === mtime) return hit.html;
  const html = fs.readFileSync(file, 'utf8');
  htmlCache.set(file, { mtime, html });
  return html;
}

function attr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function injectAppHtml(html, app, assetVersion) {
  const title = titleOf(app);
  const colors = appColors(html);
  const icon = appleIconFor(app);
  const head =
    `<link rel="manifest" href="/apps/${app.slug}/manifest.webmanifest">\n` +
    (/name=["']theme-color["']/i.test(html) ? '' : `<meta name="theme-color" content="${attr(colors.theme)}">\n`) +
    `<link rel="apple-touch-icon" href="${attr(icon)}">\n` +
    `<meta name="apple-mobile-web-app-capable" content="yes">\n` +
    `<meta name="mobile-web-app-capable" content="yes">\n` +
    `<meta name="apple-mobile-web-app-title" content="${attr(title)}">\n` +
    `<meta name="apple-mobile-web-app-status-bar-style" content="default">\n`;
  const body = `<script src="/js/app-shell.js?v=${attr(assetVersion)}" data-slug="${attr(app.slug)}" data-name="${attr(title)}" data-icon="${attr(appleIconFor(app))}" defer></script>\n`;
  let out = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '');
  out = out.includes('</head>') ? out.replace('</head>', head + '</head>') : head + out;
  out = out.includes('</body>') ? out.replace(/<\/body>(?![\s\S]*<\/body>)/, body + '</body>') : out + body;
  return out;
}

// Third-party files the app needs, cached by its service worker for offline use
function externalAssets(html) {
  const urls = new Set();
  const re = /(?:src|href)=["'](https:\/\/(?:cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com)\/[^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) urls.add(m[1].replace(/&amp;/g, '&'));
  return [...urls];
}

function localAssets(html, app) {
  const urls = new Set();
  const re = /(?:src|href)=["'](\/(?:assets|apps\/[a-z0-9_-]+)\/[^"'?#]+)["']/gi;
  let m;
  while ((m = re.exec(html))) urls.add(m[1]);
  iconsFor(app).forEach(i => urls.add(i.src));
  urls.add(appleIconFor(app));
  return [...urls].filter(u => localPath(u) && exists(localPath(u)));
}

function serviceWorker(app, html, assetVersion) {
  const scope = `/apps/${app.slug}/`;
  const version = crypto.createHash('sha1').update(html).update(String(app.updatedAt || '')).update(String(assetVersion)).digest('hex').slice(0, 10);
  const core = [scope, `/js/app-shell.js?v=${assetVersion}`, ...localAssets(html, app)];
  const cdn = externalAssets(html);
  return `/* Vyoma Pocket offline worker for ${app.slug} (v${version}) */
const CACHE = 'pocket-${app.slug}-${version}';
const PREFIX = 'pocket-${app.slug}-';
const SCOPE = ${JSON.stringify(scope)};
const CORE = ${JSON.stringify(core)};
const CDN = ${JSON.stringify(cdn)};
const CDN_HOSTS = ['cdnjs.cloudflare.com', 'unpkg.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await Promise.all(CDN.map((u) => fetch(u, { mode: 'no-cors' }).then((r) => cache.put(u, r)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function fresh(request, cache) {
  return fetch(request).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone());
    return res;
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  // The app page: network first (so updates arrive), the saved copy when offline
  if (req.mode === 'navigate' && sameOrigin && url.pathname.startsWith(SCOPE)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          fetch(req),
          new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000))
        ]);
        if (res && res.ok) cache.put(SCOPE, res.clone());
        return res;
      } catch (e) {
        return (await cache.match(SCOPE)) || (await cache.match(req)) || Response.error();
      }
    })());
    return;
  }

  // Icons, scripts, fonts: answer from the cache at once and refresh in the background
  const cacheable = (sameOrigin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith(SCOPE) || url.pathname === '/js/app-shell.js')) ||
    CDN_HOSTS.includes(url.hostname);
  if (!cacheable || (sameOrigin && url.pathname.startsWith('/api/'))) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const network = fresh(req, cache).catch(() => null);
    if (hit) { event.waitUntil(network); return hit; }
    return (await network) || Response.error();
  })());
});
`;
}

// ---------- Device checks for downloads ----------
function deviceOf(ua) {
  ua = String(ua || '');
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/CrOS/.test(ua)) return 'chromeos';
  if (/Windows NT|Win64|WOW64/i.test(ua)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac';
  if (/Linux|X11/i.test(ua)) return 'linux';
  return 'other';
}

/** A phone build requested from a computer (or the other way round). Chromebooks run Android apps. */
function wrongDevice(ext, ua) {
  const d = deviceOf(ua);
  if (ext === 'apk') return d === 'windows' || d === 'mac' || d === 'linux' || d === 'ios';
  if (ext === 'exe') return d === 'android' || d === 'ios';
  return false;
}

module.exports = {
  localPath,
  isRealBuild,
  validateUpload,
  publicApp,
  imageSize,
  appManifest,
  pocketManifest,
  readAppHtml,
  injectAppHtml,
  serviceWorker,
  wrongDevice,
  deviceOf
};
