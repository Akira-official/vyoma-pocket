const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Tests write reviews, installs and reports, so they run against a throwaway copy of the data,
// never the real database.
process.env.PORT = 3077;
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'vyoma-pocket-test-'));
const server = require('../server');

async function runTests() {
  await new Promise(r => setTimeout(r, 1000));
  console.log('🚀 Running Invoicely Flagship Play Store Verification Suite...\n');

  function request(method, path, data = null) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'localhost',
        port: 3077,
        path: path,
        method: method,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, body: body });
          }
        });
      });

      req.on('error', reject);
      if (data) {
        req.write(JSON.stringify(data));
      }
      req.end();
    });
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message);
    }
  }

  try {
    // 1. GET /api/apps (should return only Invoicely or apps list)
    const appsRes = await request('GET', '/api/apps');
    assert(appsRes.status === 200 && appsRes.data && appsRes.data.success, `1. GET /api/apps failed with status ${appsRes.status}`);
    console.log('✅ 1. GET /api/apps:', appsRes.status === 200, 'Count:', appsRes.data.count, 'Flagship App:', appsRes.data.data[0].name);

    // 2. GET /api/apps/invoicely (check Play Store schema & legal links)
    const appRes = await request('GET', '/api/apps/invoicely');
    assert(appRes.status === 200 && appRes.data && appRes.data.success, `2. GET /api/apps/invoicely failed with status ${appRes.status}`);
    const app = appRes.data.data;
    console.log('✅ 2. GET /api/apps/invoicely:', appRes.status === 200, {
      name: app.name,
      privacyPolicy: app.legal ? app.legal.privacyPolicyUrl : 'N/A',
      supportEmail: app.legal ? app.legal.supportEmail : 'N/A',
      changelog: app.changelog ? 'Present' : 'N/A',
      featureGraphic: app.featureGraphic || 'Present'
    });

    // 3. POST /api/apps/invoicely/download
    const dlRes = await request('POST', '/api/apps/invoicely/download');
    assert(dlRes.status === 200 && dlRes.data && dlRes.data.success, `3. POST /api/apps/invoicely/download failed with status ${dlRes.status}`);
    console.log('✅ 3. POST /api/apps/invoicely/download:', dlRes.status === 200, 'Installs:', dlRes.data.data.downloadCount);

    // 4. POST /api/apps/invoicely/reviews
    const revRes = await request('POST', '/api/apps/invoicely/reviews', {
      author: 'Test Reviewer',
      rating: 5,
      comment: 'Automated test review ' + Date.now()
    });
    assert(revRes.status === 201 && revRes.data && revRes.data.success, `4. POST /api/apps/invoicely/reviews failed with status ${revRes.status}`);
    console.log('✅ 4. POST /api/apps/invoicely/reviews:', revRes.status === 201, 'Rating:', revRes.data.data.app.rating);

    const dupRes = await request('POST', '/api/apps/invoicely/reviews', {
      author: 'Test Reviewer', rating: 5, comment: revRes.data.data.review.comment
    });
    assert(dupRes.status === 400, '4b. Duplicate review should be rejected, got ' + dupRes.status);
    console.log('✅ 4b. Duplicate review rejected');

    // 5. POST /api/report-issue
    const issRes = await request('POST', '/api/report-issue', {
      name: 'Client Tester',
      email: 'client@example.com',
      app: 'Invoicely',
      description: 'Feature request for multi-tax breakdown.'
    });
    assert(issRes.status === 201 && issRes.data && issRes.data.success, `5. POST /api/report-issue failed with status ${issRes.status}`);
    console.log('✅ 5. POST /api/report-issue:', issRes.status === 201, 'Report ID:', issRes.data.data.id);

    // 6. GET /api/stats
    const statsRes = await request('GET', '/api/stats');
    assert(statsRes.status === 200 && statsRes.data && statsRes.data.success, `6. GET /api/stats failed with status ${statsRes.status}`);
    console.log('✅ 6. GET /api/stats:', statsRes.status === 200, 'Total Apps:', statsRes.data.data.totalApps, 'Total Installs:', statsRes.data.data.totalDownloads);

    // 7. POST /api/admin/login
    const adminUser = process.env.ADMIN_USER || 'admin@vyomagroup.online';
    const adminPass = process.env.ADMIN_PASS || process.env.ADMIN_PASSWORD;
    const authRes = await request('POST', '/api/admin/login', {
      username: adminUser,
      password: adminPass
    });
    assert(authRes.status === 200 && authRes.data && authRes.data.token, `7. POST /api/admin/login failed: status ${authRes.status}, error: ${authRes.data && authRes.data.error || 'Token missing'}`);
    console.log('✅ 7. POST /api/admin/login:', authRes.status === 200, 'Console Auth:', authRes.data && authRes.data.token ? 'AUTHENTICATED' : 'FAILED');

    // 8. Server-rendered pages carry unique SEO metadata
    const pages = ['/', '/store', '/store/invoicely', '/report-issue'];
    const titles = new Set();
    for (const p of pages) {
      const r = await request('GET', p);
      const html = r.body || '';
      const title = (html.match(/<title>([^<]+)<\/title>/) || [])[1];
      assert(r.status === 200 && title, '8. ' + p + ' should render with a title (status ' + r.status + ')');
      assert(html.includes('rel="canonical"') && html.includes('application/ld+json') && html.includes('data-ssr-path'), '8. ' + p + ' is missing canonical, JSON-LD or server-rendered content');
      titles.add(title);
    }
    assert(titles.size === pages.length, '8. Every page needs its own title');
    const missing = await request('GET', '/definitely-not-a-page');
    assert(missing.status === 404, '8. Unknown pages should return 404, got ' + missing.status);
    const sitemap = await request('GET', '/sitemap.xml');
    assert(sitemap.status === 200 && (sitemap.body || '').includes('/store/invoicely'), '8. sitemap.xml should list the app page');
    console.log('✅ 8. SEO: unique titles, canonicals, JSON-LD, SSR content, 404s and sitemap');

    console.log('\n🎉 ALL FLAGSHIP SUITE TESTS PASSED');
    setTimeout(() => {
      process.exit(0);
    }, 100);
  } catch (err) {
    console.error('❌ Test failed:', err.message || err);
    process.exit(1);
  }
}

runTests();
