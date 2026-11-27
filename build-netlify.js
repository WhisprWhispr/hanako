const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');
const ADMIN_PUBLIC = path.join(ROOT, 'admin-panel', 'public');

console.log('🚀 [NETLIFY BUILD] Mempersiapkan file untuk deployment Netlify...');

// 1. Clean / create dist
if (fs.existsSync(DIST)) {
  fs.rmSync(DIST, { recursive: true, force: true });
}
fs.mkdirSync(DIST, { recursive: true });

// Helper to copy directory recursively
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 2. Copy Customer Web (public) into dist
console.log('📦 Menyalin file Website Utama (public -> dist)...');
copyDir(PUBLIC, DIST);

// 3. Create dist/admin and copy admin files
console.log('📦 Menyalin file Panel Admin (admin-panel/public -> dist/admin)...');
const ADMIN_DIST = path.join(DIST, 'admin');
copyDir(ADMIN_PUBLIC, ADMIN_DIST);

// 4. Ensure dist/js/admin.js exists for clean root resolution
const adminJsSrc = path.join(ADMIN_PUBLIC, 'js', 'admin.js');
const adminJsDest = path.join(DIST, 'js', 'admin.js');
if (fs.existsSync(adminJsSrc)) {
  fs.mkdirSync(path.join(DIST, 'js'), { recursive: true });
  fs.copyFileSync(adminJsSrc, adminJsDest);
}

// 5. Also create dist/admin.html pointing to admin index
const adminHtmlSrc = path.join(ADMIN_PUBLIC, 'index.html');
const adminHtmlDest = path.join(DIST, 'admin.html');
if (fs.existsSync(adminHtmlSrc)) {
  fs.copyFileSync(adminHtmlSrc, adminHtmlDest);
}

console.log('✅ [NETLIFY BUILD] Siap! Folder dist/ berhasil dibangun dengan Website Utama & Panel Admin (/admin).');
