const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const os = require('os');
const crypto = require('crypto');

// The bundled seed database ships with the code. Live data is kept in a data directory
// OUTSIDE the deploy folder so redeploys never wipe reviews, installs or issue reports.
const SEED_FILE = path.join(__dirname, 'database.json');

function resolveDataFile() {
  const candidates = [];
  if (process.env.DATA_DIR) candidates.push(process.env.DATA_DIR);
  candidates.push(path.join(os.homedir(), 'vyoma-pocket-data'));
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, 'database.json');
      if (!fs.existsSync(file) && fs.existsSync(SEED_FILE)) {
        fs.copyFileSync(SEED_FILE, file);
      }
      fs.accessSync(dir, fs.constants.W_OK);
      return file;
    } catch (e) {
      console.warn(`⚠️ [Data] Cannot use data dir ${dir}: ${e.message}`);
    }
  }
  return SEED_FILE;
}

const DB_FILE = resolveDataFile();

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) {
    crypto.timingSafeEqual(ba, ba);
    return false;
  }
  return crypto.timingSafeEqual(ba, bb);
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

class DBAdapter {
  constructor() {
    this.cache = this.readLocalDB();
    this.normalizeReviews();
    console.log(`💾 [Data] Using database file: ${DB_FILE}`);
    this.supabase = null;
    this.isSupabaseActive = false;

    if (SUPABASE_URL && SUPABASE_KEY) {
      try {
        this.supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
        this.isSupabaseActive = true;
        console.log(`🔌 [Supabase Cloud] Initialized client`);
      } catch (e) {
        this.isSupabaseActive = false;
        console.warn(`⚠️ [Supabase Fallback] Initialized local-first memory cache:`, e.message);
      }
    } else {
      console.log(`📦 [Local Mode] SUPABASE_URL/SUPABASE_ANON_KEY not set — running local-only.`);
    }
  }

  // --- In-Memory High-Speed Cache & Disk Sync ---
  readLocalDB() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
        if (!parsed.apps) parsed.apps = [];
        if (!parsed.reviews) parsed.reviews = [];
        if (!parsed.issueReports) parsed.issueReports = [];
        if (!parsed.blogs) parsed.blogs = [];
        if (!parsed.analytics) parsed.analytics = { totalVisitors: 1, pageViews: 1 };
        return parsed;
      }
    } catch (e) {
      console.error('Local DB read error:', e);
    }
    return { apps: [], reviews: [], issueReports: [], blogs: [], analytics: { totalVisitors: 1, pageViews: 1 } };
  }

  // Remove duplicate reviews (same app, author and comment) and keep app rating counts honest
  normalizeReviews() {
    const seen = new Set();
    const before = this.cache.reviews.length;
    this.cache.reviews = this.cache.reviews.filter(r => {
      const key = [r.app_slug, (r.author || '').trim().toLowerCase(), (r.comment || '').trim().toLowerCase()].join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (this.cache.reviews.length !== before) {
      this.cache.apps.forEach(app => this.recalcRating(app.slug));
      this.persistLocalDB();
      console.log(`🧹 [Data] Removed ${before - this.cache.reviews.length} duplicate review(s)`);
    }
  }

  recalcRating(slug) {
    const appReviews = this.cache.reviews.filter(r => r.app_slug === slug);
    const app = this.cache.apps.find(a => a.slug === slug);
    if (!app) return;
    app.reviewCount = appReviews.length;
    app.rating = appReviews.length
      ? parseFloat((appReviews.reduce((sum, r) => sum + r.rating, 0) / appReviews.length).toFixed(1))
      : 0;
  }

  persistLocalDB() {
    try {
      // Write atomically so a crash mid-write can never corrupt the database
      const tmp = DB_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.cache, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (e) {
      console.error('Local DB write error:', e);
    }
  }

  // --- Auth & Admin Operations ---
  async authenticateAdmin(emailOrUsername, password) {
    const emailQuery = String(emailOrUsername || '').toLowerCase().trim();
    if (!emailQuery || typeof password !== 'string' || !password) return null;
    const allowedAdmins = process.env.ALLOWED_ADMIN_EMAILS
      ? process.env.ALLOWED_ADMIN_EMAILS.split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
      : ['admin@vyomagroup.online'];

    try {
      // Only plain email characters reach the query, so it cannot alter the filter
      if (this.supabase && /^[a-z0-9._%+@-]{1,254}$/.test(emailQuery)) {
        const { data, error } = await this.supabase
          .from('admin_users')
          .select('*')
          .eq('email', emailQuery)
          .single();

        if (!error && data && safeEqual(data.password, password)) {
          return {
            id: data.id,
            email: data.email,
            role: data.role || 'superadmin'
          };
        }
      }
    } catch (err) {}

    // No built-in default password: admin sign-in is disabled until ADMIN_PASSWORD is configured
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminPassword && allowedAdmins.includes(emailQuery) && safeEqual(password, adminPassword)) {
      return {
        id: 'adm_authorized',
        email: emailQuery,
        role: 'superadmin'
      };
    }
    return null;
  }

  // --- Lightning-Fast App Operations (<1ms) ---
  async getAllApps(filter = {}) {
    let apps = [...(this.cache.apps || [])];

    if (filter.category && filter.category !== 'all') {
      apps = apps.filter(a => (a.category || '').toLowerCase() === filter.category.toLowerCase());
    }
    if (filter.query) {
      const q = filter.query.toLowerCase();
      apps = apps.filter(a => {
        const name = (a.name || '').toLowerCase();
        const desc = (a.shortDescription || a.description || '').toLowerCase();
        const cat = (a.category || '').toLowerCase();
        const tags = Array.isArray(a.tags) ? a.tags.join(' ').toLowerCase() : '';
        return name.includes(q) || desc.includes(q) || cat.includes(q) || tags.includes(q);
      });
    }

    const sort = filter.sort || 'trending';
    if (sort === 'trending') {
      apps.sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));
    } else if (sort === 'rating') {
      apps.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sort === 'downloads') {
      apps.sort((a, b) => (b.downloadCount || 0) - (a.downloadCount || 0));
    } else if (sort === 'newest') {
      apps.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }

    const populated = apps.map(app => {
      const cloned = { ...app };
      cloned.reviews = (this.cache.reviews || []).filter(r => r.app_slug === app.slug);
      return cloned;
    });

    return populated;
  }

  async getAppBySlug(slug) {
    const app = (this.cache.apps || []).find(a => a.slug === slug);
    if (!app) return null;

    const cloned = { ...app };
    cloned.reviews = (this.cache.reviews || []).filter(r => r.app_slug === slug);
    return cloned;
  }

  async createApp(appData) {
    const slug = appData.slug || appData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const now = new Date().toISOString();

    const createdApp = {
      id: 'app_' + Date.now(),
      slug: slug,
      name: appData.name || "Untitled App",
      icon: appData.icon || "/assets/icons/invoicely.png",
      featureGraphic: appData.featureGraphic || appData.icon || "",
      shortDescription: appData.shortDescription || "",
      description: appData.description || "",
      category: appData.category || "Utility",
      tags: Array.isArray(appData.tags) ? appData.tags : (typeof appData.tags === 'string' ? appData.tags.split(',').map(s=>s.trim()).filter(Boolean) : []),
      rating: parseFloat(appData.rating) || 5.0,
      reviewCount: parseInt(appData.reviewCount, 10) || 0,
      downloadCount: parseInt(appData.downloadCount, 10) || 0,
      downloads: appData.downloads || "0",
      status: appData.status || "available",
      featured: !!appData.featured,
      trendingScore: parseInt(appData.trendingScore, 10) || 85,
      version: appData.version || "1.0.0",
      versionCode: parseInt(appData.versionCode, 10) || 1,
      changelog: appData.changelog || "",
      contentRating: appData.contentRating || "Everyone (3+)",
      containsAds: !!appData.containsAds,
      developer: appData.developer || "Vyoma Group",
      legal: appData.legal || {
        privacyPolicyUrl: appData.privacyPolicyUrl || "",
        termsOfServiceUrl: appData.termsOfServiceUrl || "",
        supportEmail: appData.supportEmail || "support@vyomagroup.online",
        supportUrl: appData.supportUrl || "",
        githubUrl: appData.githubUrl || ""
      },
      graphics: appData.graphics || {
        icon: appData.icon || "/assets/icons/invoicely.png",
        featureGraphic: appData.featureGraphic || "",
        screenshots: Array.isArray(appData.screenshots) ? appData.screenshots : []
      },
      screenshots: Array.isArray(appData.screenshots) ? appData.screenshots : [],
      platforms: appData.platforms || { web: "available", android: "available", windows: "available", macos: "coming-soon", linux: "coming-soon" },
      binaries: appData.binaries || { exeUrl: "", apkUrl: "", webUrl: "", macosUrl: "", linuxUrl: "" },
      createdAt: now,
      updatedAt: now
    };

    const existingIdx = this.cache.apps.findIndex(a => a.slug === slug);
    if (existingIdx !== -1) {
      this.cache.apps[existingIdx] = createdApp;
    } else {
      this.cache.apps.push(createdApp);
    }
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('apps').upsert({
        slug: slug,
        name: createdApp.name,
        icon: createdApp.icon,
        short_description: createdApp.shortDescription,
        description: createdApp.description,
        category: createdApp.category,
        rating: createdApp.rating,
        review_count: createdApp.reviewCount,
        download_count: createdApp.downloadCount,
        downloads: createdApp.downloads,
        status: createdApp.status,
        featured: createdApp.featured,
        trending_score: createdApp.trendingScore,
        version: createdApp.version,
        developer: createdApp.developer,
        screenshots: createdApp.screenshots,
        platforms: createdApp.platforms,
        binaries: createdApp.binaries,
        updated_at: now
      }).then(() => {}).catch(() => {});
    }

    return createdApp;
  }

  async updateApp(slug, updates) {
    const now = new Date().toISOString();
    const idx = this.cache.apps.findIndex(a => a.slug === slug);
    if (idx === -1) return null;

    const existing = this.cache.apps[idx];
    const merged = {
      ...existing,
      ...updates,
      legal: { ...(existing.legal || {}), ...(updates.legal || {}) },
      graphics: { ...(existing.graphics || {}), ...(updates.graphics || {}) },
      platforms: { ...(existing.platforms || {}), ...(updates.platforms || {}) },
      binaries: { ...(existing.binaries || {}), ...(updates.binaries || {}) },
      updatedAt: now
    };

    if (updates.privacyPolicyUrl) merged.legal.privacyPolicyUrl = updates.privacyPolicyUrl;
    if (updates.termsOfServiceUrl) merged.legal.termsOfServiceUrl = updates.termsOfServiceUrl;
    if (updates.supportEmail) merged.legal.supportEmail = updates.supportEmail;
    if (updates.supportUrl) merged.legal.supportUrl = updates.supportUrl;
    if (updates.githubUrl) merged.legal.githubUrl = updates.githubUrl;
    if (updates.featureGraphic) {
      merged.featureGraphic = updates.featureGraphic;
      merged.graphics.featureGraphic = updates.featureGraphic;
    }
    if (updates.icon) {
      merged.icon = updates.icon;
      merged.graphics.icon = updates.icon;
    }
    if (updates.screenshots) {
      merged.screenshots = updates.screenshots;
      merged.graphics.screenshots = updates.screenshots;
    }

    this.cache.apps[idx] = merged;
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('apps').update({
        name: merged.name,
        short_description: merged.shortDescription,
        description: merged.description,
        category: merged.category,
        status: merged.status,
        version: merged.version,
        developer: merged.developer,
        icon: merged.icon,
        screenshots: merged.screenshots,
        platforms: merged.platforms,
        binaries: merged.binaries,
        updated_at: now
      }).eq('slug', slug).then(() => {}).catch(() => {});
    }

    return merged;
  }

  async deleteApp(slug) {
    this.cache.apps = this.cache.apps.filter(a => a.slug !== slug);
    this.cache.reviews = this.cache.reviews.filter(r => r.app_slug !== slug);
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('apps').delete().eq('slug', slug).then(() => {}).catch(() => {});
    }
    return { slug };
  }

  async incrementDownloads(slug) {
    const idx = this.cache.apps.findIndex(a => a.slug === slug);
    if (idx === -1) return null;

    const current = this.cache.apps[idx];
    const newCount = (current.downloadCount || 0) + 1;
    let downloadsStr = String(newCount);
    if (newCount >= 1000) {
      downloadsStr = (newCount / 1000).toFixed(1).replace('.0', '') + "K+";
    }
    const newTrending = (current.trendingScore || 70) + 1;

    current.downloadCount = newCount;
    current.downloads = downloadsStr;
    current.trendingScore = newTrending;
    current.updatedAt = new Date().toISOString();

    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('apps').update({
        download_count: newCount,
        downloads: downloadsStr,
        trending_score: newTrending,
        updated_at: current.updatedAt
      }).eq('slug', slug).then(() => {}).catch(() => {});
    }

    return current;
  }

  // --- User Reviews ---
  async addReview(slug, reviewData) {
    if (!this.cache.apps.some(a => a.slug === slug)) {
      throw new Error('App not found');
    }
    const author = (reviewData.author || "Anonymous User").trim().slice(0, 60);
    const comment = (reviewData.comment || "").trim().slice(0, 1000);
    if (comment.length < 3) {
      throw new Error('Please write a few words about the app');
    }
    const isDuplicate = this.cache.reviews.some(r =>
      r.app_slug === slug &&
      (r.author || '').trim().toLowerCase() === author.toLowerCase() &&
      (r.comment || '').trim().toLowerCase() === comment.toLowerCase()
    );
    if (isDuplicate) {
      throw new Error('You have already posted this review');
    }
    const newReview = {
      id: 'rev_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      app_slug: slug,
      author: author,
      rating: Math.min(5, Math.max(1, parseInt(reviewData.rating, 10) || 5)),
      comment: comment,
      date: new Date().toISOString().split('T')[0]
    };

    this.cache.reviews.unshift(newReview);

    const appReviews = this.cache.reviews.filter(r => r.app_slug === slug);
    const count = appReviews.length;
    const totalScore = appReviews.reduce((sum, r) => sum + r.rating, 0);
    const avg = count > 0 ? parseFloat((totalScore / count).toFixed(1)) : 5.0;

    const appIdx = this.cache.apps.findIndex(a => a.slug === slug);
    let updatedApp = null;
    if (appIdx !== -1) {
      this.cache.apps[appIdx].rating = avg;
      this.cache.apps[appIdx].reviewCount = count;
      this.cache.apps[appIdx].updatedAt = new Date().toISOString();
      updatedApp = this.cache.apps[appIdx];
    }
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('reviews').insert({
        app_slug: slug,
        author: newReview.author,
        rating: newReview.rating,
        comment: newReview.comment,
        date: newReview.date
      }).then(() => {
        this.supabase.from('apps').update({
          rating: avg,
          review_count: count,
          updated_at: new Date().toISOString()
        }).eq('slug', slug).then(() => {}).catch(() => {});
      }).catch(() => {});
    }

    return {
      app: updatedApp || (await this.getAppBySlug(slug)),
      review: newReview
    };
  }

  async getAllReviews() {
    return this.cache.reviews || [];
  }

  async deleteReview(reviewId) {
    const rev = this.cache.reviews.find(r => String(r.id) === String(reviewId));
    this.cache.reviews = this.cache.reviews.filter(r => String(r.id) !== String(reviewId));

    if (rev && rev.app_slug) {
      const appReviews = this.cache.reviews.filter(r => r.app_slug === rev.app_slug);
      const count = appReviews.length;
      const totalScore = appReviews.reduce((sum, r) => sum + r.rating, 0);
      const avg = count > 0 ? parseFloat((totalScore / count).toFixed(1)) : 5.0;
      const appIdx = this.cache.apps.findIndex(a => a.slug === rev.app_slug);
      if (appIdx !== -1) {
        this.cache.apps[appIdx].rating = avg;
        this.cache.apps[appIdx].reviewCount = count;
      }
    }
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('reviews').delete().eq('id', reviewId).then(() => {}).catch(() => {});
    }
    return { id: reviewId };
  }

  // --- Issue Reporting ---
  async saveIssueReport(report) {
    const reportData = {
      id: 'rep_' + Date.now(),
      name: report.name || "Anonymous",
      email: report.email || "",
      app: report.app || "General",
      description: report.description || "",
      system: report.system || "",
      createdAt: new Date().toISOString()
    };

    this.cache.issueReports.unshift(reportData);
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('issue_reports').insert({
        name: reportData.name,
        email: reportData.email,
        app: reportData.app,
        description: reportData.description,
        system: reportData.system
      }).then(() => {}).catch(() => {});
    }
    return reportData;
  }

  async getAllIssueReports() {
    return this.cache.issueReports || [];
  }

  async deleteIssueReport(reportId) {
    this.cache.issueReports = this.cache.issueReports.filter(r => String(r.id) !== String(reportId));
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('issue_reports').delete().eq('id', reportId).then(() => {}).catch(() => {});
    }
    return { id: reportId };
  }

  // --- Platform Stats ---
  async getStats() {
    const apps = this.cache.apps || [];
    const totalApps = apps.length;
    const totalDownloads = apps.reduce((sum, a) => sum + (a.downloadCount || 0), 0);
    const totalReviews = (this.cache.reviews || []).length;
    const totalIssues = (this.cache.issueReports || []).length;

    const categoryCounts = {};
    apps.forEach(a => {
      const cat = a.category || "Utility";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    return {
      totalApps,
      totalDownloads,
      totalReviews,
      totalIssues,
      categoryCounts,
      apps: apps.map(a => ({
        slug: a.slug,
        name: a.name,
        category: a.category,
        rating: a.rating,
        reviewCount: a.reviewCount,
        downloadCount: a.downloadCount,
        downloads: a.downloads,
        status: a.status
      }))
    };
  }

  // --- Blog / Journal CMS Operations ---
  async getAllBlogs() {
    return this.cache.blogs || [];
  }

  async getBlogBySlug(slug) {
    return (this.cache.blogs || []).find(b => b.slug === slug) || null;
  }

  async createBlog(blogData) {
    const slug = blogData.slug || blogData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const now = new Date().toISOString();
    const dateFormatted = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    const newBlog = {
      id: 'blog_' + Date.now(),
      slug: slug,
      title: blogData.title || "Untitled Article",
      author: blogData.author || "Vyoma Editorial Team",
      category: blogData.category || "Engineering",
      readTime: blogData.readTime || "4 min read",
      summary: blogData.summary || "",
      content: blogData.content || "",
      coverImage: blogData.coverImage || "",
      date: blogData.date || dateFormatted,
      createdAt: now,
      updatedAt: now
    };

    if (!this.cache.blogs) this.cache.blogs = [];
    const idx = this.cache.blogs.findIndex(b => b.slug === slug);
    if (idx !== -1) {
      this.cache.blogs[idx] = newBlog;
    } else {
      this.cache.blogs.unshift(newBlog);
    }
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('blogs').upsert({
        slug: slug,
        title: newBlog.title,
        author: newBlog.author,
        category: newBlog.category,
        read_time: newBlog.readTime,
        summary: newBlog.summary,
        content: newBlog.content,
        cover_image: newBlog.coverImage,
        created_at: now
      }).then(() => {}).catch(() => {});
    }

    return newBlog;
  }

  async updateBlog(slug, updates) {
    const now = new Date().toISOString();
    if (!this.cache.blogs) this.cache.blogs = [];
    const idx = this.cache.blogs.findIndex(b => b.slug === slug);
    if (idx === -1) return null;

    const existing = this.cache.blogs[idx];
    const merged = {
      ...existing,
      ...updates,
      updatedAt: now
    };

    this.cache.blogs[idx] = merged;
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('blogs').update({
        title: merged.title,
        author: merged.author,
        category: merged.category,
        read_time: merged.readTime,
        summary: merged.summary,
        content: merged.content,
        cover_image: merged.coverImage,
        updated_at: now
      }).eq('slug', slug).then(() => {}).catch(() => {});
    }

    return merged;
  }

  async deleteBlog(slug) {
    if (!this.cache.blogs) this.cache.blogs = [];
    this.cache.blogs = this.cache.blogs.filter(b => b.slug !== slug);
    this.persistLocalDB();

    if (this.supabase) {
      this.supabase.from('blogs').delete().eq('slug', slug).then(() => {}).catch(() => {});
    }
    return { slug };
  }

  mapAppFromDb(raw) {
    if (!raw) return null;
    return {
      id: raw.id,
      slug: raw.slug,
      name: raw.name,
      icon: raw.icon,
      shortDescription: raw.short_description || "",
      description: raw.description || "",
      category: raw.category || "Utility",
      rating: parseFloat(raw.rating) || 5.0,
      reviewCount: parseInt(raw.review_count, 10) || 0,
      downloadCount: parseInt(raw.download_count, 10) || 0,
      downloads: raw.downloads || "0",
      status: raw.status || "available",
      featured: !!raw.featured,
      trendingScore: raw.trending_score || 75,
      version: raw.version || "1.0.0",
      developer: raw.developer || "Vyoma Group",
      screenshots: Array.isArray(raw.screenshots) ? raw.screenshots : [],
      platforms: raw.platforms || { web: "available", android: "coming-soon", windows: "coming-soon", macos: "hidden" },
      binaries: raw.binaries || { exeUrl: "", apkUrl: "", webUrl: "", macosUrl: "" },
      createdAt: raw.created_at,
      updatedAt: raw.updated_at
    };
  }
}

module.exports = new DBAdapter();
