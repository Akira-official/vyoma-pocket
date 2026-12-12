const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.PORT = 3078;
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'vyoma-pocket-test-'));
require('../server');

async function testEndpoint(endpoint, token) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3078,
      path: endpoint,
      method: 'GET',
      headers: token ? { 'Authorization': 'Bearer ' + token } : {}
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', (err) => resolve({ status: 500, error: err.message }));
    req.end();
  });
}

async function verify() {
  console.log('🧪 Testing Strict Admin Gatekeeping...');
  
  // 1. Unauthenticated
  const unauth = await testEndpoint('/api/admin/verify', null);
  if (unauth.status === 401) {
    console.log('✅ 1. Unauthenticated request rejected with 401 Unauthorized');
  } else {
    console.error('❌ Failed: unauthenticated returned', unauth.status);
    process.exit(1);
  }

  // 2. Tampered / invalid token
  const tampered = await testEndpoint('/api/admin/verify', 'invalid-token-abc');
  if (tampered.status === 403) {
    console.log('✅ 2. Tampered token rejected with 403 Forbidden');
  } else {
    console.error('❌ Failed: tampered token returned', tampered.status);
    process.exit(1);
  }

  // 3. Login to get valid token
  const loginData = JSON.stringify({ username: (process.env.ALLOWED_ADMIN_EMAILS || 'admin@vyomagroup.online').split(',')[0].trim(), password: process.env.ADMIN_PASSWORD || '' });
  const token = await new Promise((resolve) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3078,
      path: '/api/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginData) }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data).token));
    });
    req.write(loginData);
    req.end();
  });

  // 4. Authenticated with valid token
  const auth = await testEndpoint('/api/admin/verify', token);
  if (auth.status === 200 && auth.body.authenticated === true) {
    console.log('✅ 3. Authenticated session verified with 200 OK & authenticated: true');
  } else {
    console.error('❌ Failed: authenticated verify returned', auth.status, auth.body);
    process.exit(1);
  }

  // 5. Paper theme integrity
  console.log('\n🧪 Testing Paper Theme CSS Integrity...');
  const css = fs.readFileSync(path.join(__dirname, '../public/css/pocket.css'), 'utf-8');
  const checks = [
    [':root[data-theme="dark"]', 'night ink theme tokens'],
    ['env(safe-area-inset-bottom, 0px)', 'iOS safe area on the mobile bar'],
    ['prefers-reduced-motion', 'reduced motion support'],
    ['[hidden] { display: none !important; }', 'hidden attribute always wins']
  ];
  checks.forEach(([needle, label], i) => {
    if (!css.includes(needle)) { console.error('❌ Missing', label); process.exit(1); }
    console.log('✅ ' + (4 + i) + '. pocket.css has ' + label);
  });

  console.log('\n🎉 ALL SECURITY & LAYOUT CHECKS PASSED');
  setTimeout(() => process.exit(0), 100);
  console.log('');
}

setTimeout(verify, 800);
