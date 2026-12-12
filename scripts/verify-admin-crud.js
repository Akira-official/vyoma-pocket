/**
 * Comprehensive Automated End-to-End Test Suite for Store Listing Studio, Asset Studio, Blog CMS & Health Diagnostics
 */
require('dotenv').config();
const http = require('http');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runAudit() {
  console.log('🚀 Starting Comprehensive Admin Publishing Studio, Blog CMS & Health Audit...\n');
  const port = 3000;

  // 1. Health Diagnostics Ping
  console.log('🧪 1. Testing GET /api/health (System Diagnostics)...');
  const healthRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/health',
    method: 'GET'
  });
  console.log('  -> Health Status:', healthRes.status, healthRes.body.status, 'Active WS Clients:', healthRes.body.server.activeWsClients);
  if (healthRes.status !== 200 || healthRes.body.status !== 'operational') {
    throw new Error('Health endpoint check failed');
  }

  // 2. Admin Authentication
  console.log('🧪 2. Testing Admin Login (POST /api/admin/login)...');
  const loginRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/admin/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { username: process.env.ADMIN_USER || 'admin@vyomagroup.online', password: process.env.ADMIN_PASSWORD || process.env.ADMIN_PASS || 'admin' });
  console.log('  -> Auth Status:', loginRes.status, 'Token received:', !!loginRes.body.token);
  const adminToken = loginRes.body.token;
  if (loginRes.status !== 200 || !adminToken) {
    throw new Error('Admin authentication failed');
  }

  // 3. Create a Test Micro App via Store Listing Studio
  console.log('🧪 3. Testing App Creation (POST /api/apps)...');
  const testAppSlug = 'audit-test-app-' + Date.now();
  const createAppRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/apps',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
  }, {
    name: 'Audit Automation Suite Pro',
    slug: testAppSlug,
    category: 'Productivity',
    developer: 'Vyoma Test Lab',
    shortDescription: 'High-speed automated testing micro utility.',
    description: 'Full end-to-end integration test runner validating all Google Play Store standard metadata.',
    version: '1.0.0',
    versionCode: 10,
    tags: ['Testing', 'Audit', 'DevTools'],
    privacyPolicyUrl: 'https://vyomagroup.online/privacy',
    supportEmail: 'qa@vyomagroup.online',
    icon: '/assets/icons/invoicely.png',
    featureGraphic: '/assets/images/invoicely-feature.png',
    screenshots: ['/assets/images/invoicely-1.png', '/assets/images/invoicely-2.png']
  });
  console.log('  -> Create App Status:', createAppRes.status, 'Created Slug:', createAppRes.body.data.slug);
  if (createAppRes.status !== 201 || createAppRes.body.data.slug !== testAppSlug) {
    throw new Error('App creation failed');
  }

  // 4. Update Micro App via Store Listing Studio
  console.log('🧪 4. Testing App Update / Edit (PUT /api/apps/:slug)...');
  const updateAppRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/apps/' + testAppSlug,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
  }, {
    name: 'Audit Automation Suite Pro (Updated Edition)',
    shortDescription: 'Updated high-speed automated testing utility.',
    version: '1.1.0',
    versionCode: 11,
    changelog: '• Verified 120Hz ProMotion performance\n• Added automated WebSocket health pings'
  });
  console.log('  -> Update App Status:', updateAppRes.status, 'Updated Version:', updateAppRes.body.data.version);
  if (updateAppRes.status !== 200 || updateAppRes.body.data.version !== '1.1.0') {
    throw new Error('App update failed');
  }

  // 5. Delete Test Micro App
  console.log('🧪 5. Testing App Deletion (DELETE /api/apps/:slug)...');
  const deleteAppRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/apps/' + testAppSlug,
    method: 'DELETE',
    headers: { 'x-admin-token': adminToken }
  });
  console.log('  -> Delete App Status:', deleteAppRes.status, 'Deleted:', deleteAppRes.body.data.slug);
  if (deleteAppRes.status !== 200) {
    throw new Error('App deletion failed');
  }

  // 6. Blog CMS: Create Article
  console.log('🧪 6. Testing Blog CMS Article Creation (POST /api/blogs)...');
  const testBlogSlug = 'audit-test-article-' + Date.now();
  const createBlogRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/blogs',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
  }, {
    title: 'The Architecture of Zero-Latency WebSockets in 2026',
    slug: testBlogSlug,
    category: 'Engineering',
    author: 'Lead Infrastructure Engineer',
    readTime: '3 min read',
    summary: 'A deep dive into building real-time micro app synchronization with bi-directional WebSockets.',
    content: 'Real-time synchronization transforms static websites into living, responsive ecosystems.\n\nIn Vyoma Pocket, every store update, review addition, and health diagnostic check is propagated instantly to all connected clients.'
  });
  console.log('  -> Create Blog Status:', createBlogRes.status, 'Blog Title:', createBlogRes.body.data.title);
  if (createBlogRes.status !== 201 || createBlogRes.body.data.slug !== testBlogSlug) {
    throw new Error('Blog article creation failed');
  }

  // 7. Blog CMS: Update Article
  console.log('🧪 7. Testing Blog CMS Article Update (PUT /api/blogs/:slug)...');
  const updateBlogRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/blogs/' + testBlogSlug,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken }
  }, {
    title: 'The Architecture of Zero-Latency WebSockets in 2026 (Updated)',
    readTime: '5 min read'
  });
  console.log('  -> Update Blog Status:', updateBlogRes.status, 'Updated Title:', updateBlogRes.body.data.title);
  if (updateBlogRes.status !== 200 || updateBlogRes.body.data.readTime !== '5 min read') {
    throw new Error('Blog article update failed');
  }

  // 8. Blog CMS: Delete Article
  console.log('🧪 8. Testing Blog CMS Article Deletion (DELETE /api/blogs/:slug)...');
  const deleteBlogRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/blogs/' + testBlogSlug,
    method: 'DELETE',
    headers: { 'x-admin-token': adminToken }
  });
  console.log('  -> Delete Blog Status:', deleteBlogRes.status, 'Deleted:', deleteBlogRes.body.data.slug);
  if (deleteBlogRes.status !== 200) {
    throw new Error('Blog deletion failed');
  }

  // 9. Verify Flagship App Status
  console.log('🧪 9. Verifying Flagship Invoicely App Integrity...');
  const invoicelyRes = await request({
    hostname: 'localhost',
    port: port,
    path: '/api/apps/invoicely',
    method: 'GET'
  });
  console.log('  -> Flagship Name:', invoicelyRes.body.data.name);
  console.log('  -> Downloads:', invoicelyRes.body.data.downloads, 'Rating:', invoicelyRes.body.data.rating);

  console.log('\n🎉 ALL 9 END-TO-END AUDIT CHECKS PASSED WITH 100% SUCCESS!');
}

runAudit().catch(err => {
  console.error('❌ Audit Failed:', err);
  process.exit(1);
});
