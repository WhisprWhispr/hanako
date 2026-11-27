// Master Runner: Menjalankan Website Utama & Panel Admin Secara Terpisah
const { spawn } = require('child_process');
const path = require('path');

console.log('----------------------------------------------------');
console.log('🚀 Menyalakan Server Hanako Kopi (Terpisah)...');
console.log('----------------------------------------------------');

const nodeBin = process.execPath;

// 1. Jalankan Website Utama (Port 3000)
const webProcess = spawn(nodeBin, [path.join(__dirname, 'server.js')], {
  cwd: __dirname,
  stdio: 'inherit'
});

// 2. Jalankan Panel Admin (Port 5000)
const adminProcess = spawn(nodeBin, [path.join(__dirname, 'admin-panel', 'server.js')], {
  cwd: path.join(__dirname, 'admin-panel'),
  stdio: 'inherit'
});

webProcess.on('error', (err) => {
  console.error('❌ Gagal menjalankan Website Utama:', err);
});

adminProcess.on('error', (err) => {
  console.error('❌ Gagal menjalankan Panel Admin:', err);
});

// Handle termination cleanly
const shutdown = () => {
  console.log('\n🛑 Menghentikan seluruh server Hanako Kopi...');
  webProcess.kill();
  adminProcess.kill();
  process.exit();
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
