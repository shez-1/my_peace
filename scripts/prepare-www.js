// Prepares the lightweight web shell in www/ for Capacitor Android packaging.
// Full audio tracks stream from GitHub Pages (server.url) and cache offline via sw.js,
// keeping the install-once APK small (~4 MB) and automatically up to date.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'www');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const filesToCopy = [
  'index.html',
  'offline.html',
  'manifest.webmanifest',
  'sw.js',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png'
];

for (const file of filesToCopy) {
  const srcPath = path.join(root, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(outDir, file));
  }
}

console.log('Prepared Capacitor web shell in www/');
