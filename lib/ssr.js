/**
 * Server-side rendering for Vyoma Pocket.
 * Runs the same view files the browser uses inside an isolated VM context, so every
 * URL ships real HTML, a unique title/description, canonical and JSON-LD to crawlers.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const PUBLIC = path.join(__dirname, '..', 'public');

// Browser bundle order (one request instead of 18)
const BUNDLE_FILES = [
  'js/config.js', 'js/utils.js', 'js/install.js', 'js/art.js', 'js/theme.js', 'js/confetti.js', 'js/ws.js', 'js/state.js', 'js/api.js',
  'js/platform.js', 'js/mascot.js', 'js/lightbox.js', 'js/seo.js',
  'js/views/homeView.js', 'js/views/storeView.js', 'js/views/detailView.js', 'js/views/blogView.js',
  'js/views/reportView.js', 'js/views/notFoundView.js', 'js/views/adminView.js',
  'js/router.js', 'js/main.js'
];

// Isomorphic files that are safe to run on the server
const SSR_FILES = [
  'js/utils.js', 'js/install.js', 'js/art.js', 'js/seo.js', 'js/views/homeView.js', 'js/views/storeView.js', 'js/views/detailView.js',
  'js/views/blogView.js', 'js/views/reportView.js', 'js/views/notFoundView.js'
];

function read(rel) {
  return fs.readFileSync(path.join(PUBLIC, rel), 'utf8');
}

function buildBundle() {
  const code = BUNDLE_FILES.map(f => `/* ${f} */\n${read(f)}\n;`).join('\n');
  const css = read('css/pocket.css');
  const version = crypto.createHash('sha1').update(code).update(css).update(read('js/app-shell.js')).digest('hex').slice(0, 10);
  return { code, version };
}

function createRenderer() {
  const context = { console, URLSearchParams };
  context.window = context;
  vm.createContext(context);
  SSR_FILES.forEach(f => vm.runInContext(read(f), context, { filename: f }));
  return context;
}

function sortApps(apps, sort) {
  const list = apps.slice();
  if (sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (sort === 'downloads') list.sort((a, b) => (b.downloadCount || 0) - (a.downloadCount || 0));
  else if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  else list.sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
  return list;
}

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\' + 'u2028')
    .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\' + 'u2029');
}

// Search engine ownership tags, set from hosting env vars (no code change needed)
function verificationTags() {
  const tags = [];
  const clean = v => String(v || '').replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 120);
  if (process.env.GOOGLE_SITE_VERIFICATION) tags.push(`<meta name="google-site-verification" content="${clean(process.env.GOOGLE_SITE_VERIFICATION)}">`);
  if (process.env.BING_SITE_VERIFICATION) tags.push(`<meta name="msvalidate.01" content="${clean(process.env.BING_SITE_VERIFICATION)}">`);
  return tags.length ? '\n  ' + tags.join('\n  ') : '';
}

class PageRenderer {
  constructor() {
    this.reload();
  }

  reload() {
    this.ctx = createRenderer();
    this.bundle = buildBundle();
    this.template = read('index.html').replace(/__ASSET_VERSION__/g, this.bundle.version);
  }

  /**
   * Render a full HTML page for a request path.
   * data: { apps, blogs, stats }
   */
  render(pathname, query, data, userAgent) {
    const ctx = this.ctx;
    const device = ctx.VyomaInstall.detect(userAgent || '');
    const q = typeof query.q === 'string' ? query.q.slice(0, 80) : '';
    const state = {
      apps: data.apps || [],
      blogs: data.blogs || [],
      stats: data.stats || {},
      savedSlugs: [],
      selectedCategory: 'all',
      searchQuery: q,
      sortBy: 'trending',
      device
    };
    ctx.VyomaState = {
      get: () => state,
      getFilteredApps: () => {
        const needle = q.trim().toLowerCase();
        const filtered = state.apps.filter(a => !needle ||
          [a.name, a.shortDescription, a.description, a.category].join(' ').toLowerCase().includes(needle));
        return sortApps(filtered, state.sortBy);
      }
    };

    const info = ctx.VyomaSEO.meta(pathname, state, query);
    let body = '';
    let m;
    try {
      if (info.status === 404) body = ctx.NotFoundView.render();
      else if (pathname === '/') body = ctx.HomeView.render();
      else if (pathname === '/store') body = ctx.StoreView.render();
      else if ((m = pathname.match(/^\/store\/([a-z0-9_-]+)$/i))) body = ctx.DetailView.render(m[1]);
      else if (pathname === '/blog') body = ctx.BlogView.renderList();
      else if ((m = pathname.match(/^\/blog\/([a-z0-9_-]+)$/i))) body = ctx.BlogView.renderArticle(m[1]);
      else if (pathname === '/report-issue') body = ctx.ReportView.render(typeof query.app === 'string' ? query.app : '');
    } catch (err) {
      console.error('SSR render error for', pathname, err);
      body = '';
    }

    const ssrKey = pathname;
    const boot = { apps: state.apps, blogs: state.blogs, stats: state.stats, device };

    const html = this.template
      .replace('<!--SEO_HEAD-->', ctx.VyomaSEO.headTags(info) + verificationTags())
      .replace('<main id="view-container" tabindex="-1"><!--SSR_CONTENT--></main>',
        body
          ? `<main id="view-container" tabindex="-1" data-ssr-path="${ctx.VyomaUtils.escapeHTML(ssrKey)}">${body}</main>`
          : '<main id="view-container" tabindex="-1"></main>')
      .replace('<!--BOOT_DATA-->', `<script>window.__VYOMA_BOOT__=${safeJson(boot)};</script>`);

    return { status: info.status, html };
  }

  meta(pathname, data) {
    return this.ctx.VyomaSEO.meta(pathname, { apps: data.apps || [], blogs: data.blogs || [] }, {});
  }

  splitName(name) {
    return this.ctx.VyomaUtils.splitName(name);
  }
}

module.exports = { PageRenderer };
