const express = require('express');
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const { Readable } = require('stream');
const cloudinary = require('cloudinary').v2;

const app = express();
const PORT = process.env.ADMIN_PORT || 5000;

// Cloudinary Configuration (Langsung di dalam kode tanpa tergantung .env)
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

// Serve Admin Static Files
app.use(express.static(path.join(__dirname, 'public')));

// Multer memory storage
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

// API: Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    panel: 'HANAKO KOPI Dedicated Admin Panel',
    port: PORT,
    cloudinary: CLOUDINARY_CLOUD_NAME
  });
});

// API: Upload Image to Cloudinary
app.post('/api/upload', upload.single('image'), async (req, res) => {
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

// API: Delete Image from Cloudinary
app.delete('/api/upload', async (req, res) => {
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

// Root serves admin panel
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`===============================================`);
  console.log(`⚙️  [PANEL ADMIN] HANAKO KOPI AKTIF`);
  console.log(`🔐 URL Panel Admin : http://localhost:${PORT}`);
  console.log(`☁️  Cloudinary Cloud: ${CLOUDINARY_CLOUD_NAME}`);
  console.log(`===============================================`);
});
