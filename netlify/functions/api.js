const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');
const multer = require('multer');
const { Readable } = require('stream');
const cloudinary = require('cloudinary').v2;

const app = express();

// Configuration langsung tertanam di kode (tanpa ketergantungan file .env)
const BORDERPAY_API_KEY = 'bp_live_WGcGYu8MI-_A7fipjZBfBLdweqqDM-Kk';
const BORDERPAY_BASE_URL = 'https://borderpay.id/api/v1';

const CLOUDINARY_CLOUD_NAME = 'j7mhc4ww';
const CLOUDINARY_API_KEY = '772491548848661';
const CLOUDINARY_API_SECRET = '3vq3XehvL5DaLo2_I1dhGpPAdsk';

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Multer in-memory storage for serverless file upload
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Hanya file gambar (JPG, PNG, WebP) yang diperbolehkan!'));
    }
  }
});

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

// Router for all endpoints
const router = express.Router();

// 1. Health Check
router.get('/health', (req, res) => {
  res.json({
    status: 'online',
    appName: 'HANAKO KOPI (Netlify Serverless)',
    borderpayReady: true,
    cloudinaryReady: true,
    time: new Date().toISOString()
  });
});

// 2. Create QRIS Payment
router.post('/payment/qris', async (req, res) => {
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

    console.log(`[BORDERPAY] Serverless Requesting QRIS for ${txId} - Rp ${amount}`);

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
    const expiryDate = new Date(Date.now() + 60 * 60 * 1000);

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

// 3. Check Payment Status
router.get('/payment/status/:transactionId', async (req, res) => {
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

// 4. Webhook Borderpay
router.post('/payment/webhook', async (req, res) => {
  try {
    const body = req.body;
    console.log('[BORDERPAY WEBHOOK RECEIVED]:', body);
    res.json({ received: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Upload Image to Cloudinary (Admin Panel)
router.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Tidak ada file gambar yang diunggah' });
    }

    const uploadToCloudinary = (buffer) => {
      return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: 'hanako-kopi/menu',
            transformation: [
              { width: 800, height: 800, crop: 'limit' },
              { quality: 'auto', fetch_format: 'auto' }
            ]
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        Readable.from(buffer).pipe(uploadStream);
      });
    };

    const uploadResult = await uploadToCloudinary(req.file.buffer);

    res.json({
      success: true,
      message: 'Foto berhasil diunggah ke Cloudinary',
      data: {
        url: uploadResult.secure_url,
        public_id: uploadResult.public_id,
        format: uploadResult.format,
        width: uploadResult.width,
        height: uploadResult.height
      }
    });
  } catch (error) {
    console.error('Error saat upload ke Cloudinary:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengunggah foto ke Cloudinary',
      error: error.message
    });
  }
});

// 6. Delete Image from Cloudinary
router.delete('/upload', async (req, res) => {
  try {
    const { public_id } = req.body;
    if (!public_id) {
      return res.status(400).json({ success: false, message: 'public_id diperlukan' });
    }
    const result = await cloudinary.uploader.destroy(public_id);
    res.json({ success: true, result });
  } catch (error) {
    console.error('Error saat menghapus dari Cloudinary:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Mount router on both '/api' and '/' to handle any Netlify redirect rewrite shape
app.use('/api', router);
app.use('/', router);

module.exports.handler = serverless(app);
