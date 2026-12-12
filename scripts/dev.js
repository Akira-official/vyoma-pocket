// Local development: keeps test data inside the project instead of the home folder,
// and creates a throwaway console password (saved in .data/, which git ignores)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', '.data');
fs.mkdirSync(dataDir, { recursive: true });
process.env.DATA_DIR = dataDir;
process.env.PORT = process.env.PORT || '4180';

if (!process.env.ADMIN_PASSWORD) {
  const file = path.join(dataDir, 'dev-admin-password.txt');
  if (!fs.existsSync(file)) fs.writeFileSync(file, 'dev-' + crypto.randomBytes(12).toString('hex') + '\n');
  process.env.ADMIN_PASSWORD = fs.readFileSync(file, 'utf8').trim();
  console.log(`🔑 [Dev] Console sign-in: admin@vyomagroup.online / password in ${file}`);
}

require('../server.js');
