const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Borderpay Configuration (Langsung di dalam kode tanpa tergantung .env)
const BORDERPAY_API_KEY = 'bp_live_WGcGYu8MI-_A7fipjZBfBLdweqqDM-Kk';
const BORDERPAY_BASE_URL = 'https://borderpay.id/api/v1';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Format Rupiah
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(parseInt(amount));
}

// Helper generate ID Transaksi HNK (Prefix HNK- diikuti 3 huruf besar/kecil acak + 4 angka)
function generateHnkTransactionId() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const allChars = upper + lower;
  const chars = [
    upper.charAt(Math.floor(Math.random() * upper.length)),
    lower.charAt(Math.floor(Math.random() * lower.length)),
    allChars.charAt(Math.floor(Math.random() * allChars.length))
  ];
  chars.sort(() => Math.random() - 0.5);
  const threeLetters = chars.join('');
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `HNK-${threeLetters}${digits}`;
}

// ==========================================
// API: Health Check
// ==========================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    appName: 'HANAKO KOPI',
    borderpayReady: Boolean(BORDERPAY_API_KEY),
    time: new Date().toISOString()
  });
});

// ==========================================
// 1. CREATE QRIS PAYMENT (BORDERPAY)
// ==========================================
app.post('/api/payment/qris', async (req, res) => {
  try {
    const { amount, customer_name, reference_id } = req.body;

    if (!amount || parseInt(amount) < 1000) {
      return res.status(400).json({
        success: false,
        error: 'Minimum pembayaran QRIS adalah Rp 1.000'
      });
    }

    const txId = reference_id || generateHnkTransactionId();
    const payload = {
      amount: parseInt(amount),
      method: 'qris',
      reference_id: txId
    };

    console.log(`[BORDERPAY] Requesting QRIS for ${txId} - Rp ${amount}`);

    const response = await fetch(`${BORDERPAY_BASE_URL}/payments`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${BORDERPAY_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[BORDERPAY ERROR]', data);
      return res.status(response.status).json({
        success: false,
        error: data.message || data.error || 'Gagal membuat pembayaran QRIS di Borderpay',
        details: data
      });
    }

    const qrString = data.qr_string || '';
    const qrCodeUrl = qrString ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrString)}` : '';
    const expiryDate = new Date(Date.now() + 60 * 60 * 1000); // 1 jam

    res.json({
      success: true,
      data: {
        transactionId: data.reference_id || txId,
        qr_string: qrString,
        qrCodeUrl: qrCodeUrl,
        amount: parseInt(amount),
        totalFormatted: formatRupiah(amount),
        expiredAtISO: expiryDate.toISOString(),
        expiredAtFormatted: expiryDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        payUrl: data.pay_url || '',
        raw: data
      }
    });
  } catch (error) {
    console.error('Borderpay Request Error:', error);
    res.status(500).json({
      success: false,
      error: 'Terjadi kesalahan server saat menghubungi Borderpay',
      details: error.message
    });
  }
});

// ==========================================
// 2. CHECK STATUS PEMBAYARAN (BORDERPAY)
// ==========================================
app.get('/api/payment/status/:transactionId', async (req, res) => {
  try {
    const { transactionId } = req.params;

    const response = await fetch(`${BORDERPAY_BASE_URL}/payments/${transactionId}`, {
      headers: {
        'Authorization': `Bearer ${BORDERPAY_API_KEY}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: data.message || 'Gagal mengecek status transaksi di Borderpay'
      });
    }

    const statusUpper = (data.status || '').toUpperCase();
    const isPaid = ['PAID', 'SUCCESS', 'SETTLEMENT', 'COMPLETED'].includes(statusUpper);

    res.json({
      success: true,
      data: {
        transactionId: data.reference_id || transactionId,
        status: isPaid ? 'PAID' : (statusUpper || 'PENDING'),
        isPaid: isPaid,
        amount: data.amount,
        paid_at: data.paid_at,
        qrCodeUrl: data.qr_code_url || data.qr_url || data.qr_code || (data.qr_string ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(data.qr_string)}` : null),
        raw: data
      }
    });
  } catch (error) {
    console.error('Borderpay Check Status Error:', error);
    res.status(500).json({
      success: false,
      error: 'Gagal mengecek status pembayaran',
      details: error.message
    });
  }
});

// ==========================================
// 3. WEBHOOK BORDERPAY (Optional callback)
// ==========================================
app.post('/api/payment/webhook', async (req, res) => {
  try {
    const body = req.body;
    console.log('[BORDERPAY WEBHOOK RECEIVED]:', body);
    res.json({ received: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// Route: Riwayat Transaksi Page
// ==========================================
app.get('/riwayat', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'riwayat.html'));
});

// All other routes serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`===============================================`);
  console.log(`☕ [WEBSITE UTAMA] HANAKO KOPI AKTIF`);
  console.log(`🌐 Website URL    : http://localhost:${PORT}`);
  console.log(`💳 Pembayaran QRIS: Borderpay API (Aktif)`);
  console.log(`📜 Riwayat Pesanan: http://localhost:${PORT}/riwayat`);
  console.log(`===============================================`);
});
