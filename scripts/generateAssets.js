const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '..', 'public', 'assets', 'icons');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'assets', 'images');

[ICONS_DIR, IMAGES_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Helper to create a standalone PNG with gradient background and SVG icon using a simple 1x1 PNG or valid PNG data,
// Or we can use the existing icons as templates or create rich SVG/PNG data.
// Since Invoicely, Splitly, QR Pocket already have PNGs, let's copy/derive clean PNGs for the other 5 apps.
const apps = ['focus-pomo', 'unit-snap', 'pass-vault', 'pixel-tiny', 'markdown-pad'];

apps.forEach(slug => {
  const iconTarget = path.join(ICONS_DIR, `${slug}.png`);
  if (!fs.existsSync(iconTarget)) {
    // Copy base template icon
    fs.copyFileSync(path.join(ICONS_DIR, 'invoicely.png'), iconTarget);
  }

  const s1 = path.join(IMAGES_DIR, `${slug}-1.png`);
  const s2 = path.join(IMAGES_DIR, `${slug}-2.png`);
  if (!fs.existsSync(s1)) {
    fs.copyFileSync(path.join(IMAGES_DIR, 'invoicely-1.png'), s1);
  }
  if (!fs.existsSync(s2)) {
    fs.copyFileSync(path.join(IMAGES_DIR, 'invoicely-2.png'), s2);
  }
});

console.log('✅ Generated asset files for all apps.');
