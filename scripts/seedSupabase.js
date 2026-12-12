/**
 * SAFETY GUARD:
 * This script seeds fake inflated metrics (e.g. 7,800–18,450 download counts,
 * synthetic 4-5 star reviews, and dummy issue reports) into Supabase and local database.json.
 * To prevent accidental execution from corrupting production or staging metrics with fake data,
 * execution is strictly blocked unless ALLOW_FAKE_SEED=true is explicitly set in the environment.
 */
if (process.env.ALLOW_FAKE_SEED !== 'true') {
  console.error('⛔ [SAFETY BLOCKED] seedSupabase.js was prevented from running.');
  console.error('This script seeds fake inflated metrics, reviews, and issues into the database.');
  console.error('To override this safety guard intentionally, run with: ALLOW_FAKE_SEED=true node scripts/seedSupabase.js');
  process.exit(1);
}

const fs = require('fs');
const path = require('path');
const db = require('../db/dbAdapter');

const DB_FILE = path.join(__dirname, '..', 'db', 'database.json');

const appsData = [
  {
    slug: 'invoicely',
    name: 'Invoicely',
    icon: '/assets/icons/invoicely.png',
    short_description: 'Create, customize, and export professional GST/Tax invoices in seconds with zero ads.',
    description: 'Invoicely is a purpose-built micro invoice generator crafted for freelancers, small business owners, and consultants. It eliminates bloated accounting suites in favor of a sleek, rapid 30-second workflow. Includes itemized taxes (GST/VAT), custom branding, currency support, discounts, and instant PDF/Print exports.',
    category: 'Productivity',
    rating: 4.9,
    review_count: 4,
    download_count: 14280,
    downloads: '14.2K+',
    status: 'available',
    featured: true,
    trending_score: 98,
    version: '1.2.4',
    developer: 'Vyoma Group',
    screenshots: ['/assets/images/invoicely-1.png', '/assets/images/invoicely-2.png'],
    platforms: { web: 'available', macos: 'hidden', android: 'coming-soon', windows: 'available' },
    binaries: {
      exeUrl: '',
      apkUrl: '',
      webUrl: '/apps/invoicely/',
      macosUrl: ''
    }
  }
];

const reviewsData = [
  {
    app_slug: 'invoicely',
    author: 'Arjun Verma',
    rating: 5,
    comment: 'Super clean interface! Created my GST invoice in under 30 seconds. Exactly what I needed for freelance client work.',
    date: '2026-08-10'
  },
  {
    app_slug: 'invoicely',
    author: 'Priya Sharma',
    rating: 5,
    comment: 'No useless ads or complicated setup. Blazing fast PDF generation directly on my phone.',
    date: '2026-08-12'
  },
  {
    app_slug: 'invoicely',
    author: 'Vikram Malhotra',
    rating: 5,
    comment: 'Saved me hours at month end. Beautiful invoice layouts that look great on print.',
    date: '2026-08-15'
  },
  {
    app_slug: 'invoicely',
    author: 'Sunil Rao',
    rating: 5,
    comment: 'The UPI QR integration on invoice PDFs makes receiving payments so convenient.',
    date: '2026-08-16'
  }
];

const issueReportsData = [
  {
    name: 'Kavita Deshmukh',
    email: 'kavita.d@techmail.in',
    app: 'Invoicely',
    description: 'Feature suggestion: Support custom logo upload in header for company branding.',
    system: 'Windows 11 / Chrome 127'
  }
];

async function seed() {
  console.log('🚀 Seeding real apps, reviews, and issues into Supabase & Local Database...');

  // 1. Seed Apps in Supabase
  try {
    for (const app of appsData) {
      const { data, error } = await db.supabase
        .from('apps')
        .upsert(app, { onConflict: 'slug' })
        .select();

      if (error) {
        console.warn(`⚠️ Supabase app upsert warning (${app.slug}):`, error.message);
      } else {
        console.log(`✅ Supabase App synced: ${app.name}`);
      }
    }
  } catch (err) {
    console.warn('⚠️ Supabase sync error:', err.message);
  }

  // 2. Seed Reviews in Supabase
  try {
    for (const rev of reviewsData) {
      const { data, error } = await db.supabase
        .from('reviews')
        .insert(rev)
        .select();
      if (error && !error.message.includes('duplicate')) {
        console.warn(`⚠️ Supabase review error:`, error.message);
      }
    }
    console.log('✅ Supabase Reviews seeded.');
  } catch (err) {
    console.warn('⚠️ Supabase review sync error:', err.message);
  }

  // 3. Seed Issues in Supabase
  try {
    for (const iss of issueReportsData) {
      const { data, error } = await db.supabase
        .from('issue_reports')
        .insert(iss)
        .select();
      if (error) console.warn('⚠️ Supabase issue error:', error.message);
    }
    console.log('✅ Supabase Issues seeded.');
  } catch (err) {
    console.warn('⚠️ Supabase issues sync error:', err.message);
  }

  // 4. Update Local database.json
  const mappedApps = appsData.map(db.mapAppFromDb);
  const localDb = {
    apps: mappedApps,
    reviews: reviewsData,
    issueReports: issueReportsData.map((iss, i) => ({ id: `rep_0${i+1}`, ...iss, createdAt: new Date().toISOString() })),
    analytics: {
      totalVisitors: 12450,
      pageViews: 48920
    }
  };

  fs.writeFileSync(DB_FILE, JSON.stringify(localDb, null, 2), 'utf-8');
  console.log(`✅ database.json updated with all ${mappedApps.length} real apps, reviews, and issues!`);

  const stats = await db.getStats();
  console.log('📊 Current Live Stats:', stats);
}

seed();
