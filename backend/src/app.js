// Merakit aplikasi Express tanpa menyalakan server, sehingga dapat diuji.
// server.js memanggil buatApp() lalu app.listen().

const express = require('express');
const cors = require('cors');
const session = require('express-session');

const NAMA_COOKIE_SESI = 'spk.sid';
const LAMA_SESI_MS = 8 * 60 * 60 * 1000; // 8 jam, satu hari kerja
const PANJANG_MINIMAL_RAHASIA = 32;

// pilihan:
//   rahasiaSesi       : wajib, dari SESSION_SECRET di .env
//   repoPengguna      : bawaan penggunaRepository (pengujian memakai tiruan)
//   db                : bawaan pool, untuk /api/health
//   pasangRuteTambahan: opsional, fungsi (app) => {} untuk memasang route lain
//                       sebelum penangan galat (dipakai pengujian)
function buatApp({ rahasiaSesi, repoPengguna, db, pasangRuteTambahan } = {}) {
  if (typeof rahasiaSesi !== 'string' || rahasiaSesi.length < PANJANG_MINIMAL_RAHASIA) {
    throw new Error(
      `SESSION_SECRET wajib diisi di .env, minimal ${PANJANG_MINIMAL_RAHASIA} karakter acak.`
    );
  }

  const app = express();
  app.locals.repoPengguna = repoPengguna || require('./repositories/penggunaRepository');
  app.locals.namaCookieSesi = NAMA_COOKIE_SESI;
  const pool = db || require('./config/database');

  app.use(cors());
  app.use(express.json());
  app.use(session({
    name: NAMA_COOKIE_SESI,
    secret: rahasiaSesi,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,                                  // tidak bisa dibaca JavaScript
      sameSite: 'lax',                                 // menutup CSRF
      secure: process.env.NODE_ENV === 'production',   // wajib HTTPS saat produksi
      maxAge: LAMA_SESI_MS,
    },
  }));

  // Terbuka tanpa masuk: memeriksa server dan database.
  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'terhubung' });
    } catch (err) {
      console.error('Galat database:', err.message);
      res.status(500).json({ status: 'error', database: 'tidak terhubung' });
    }
  });

  app.use('/api/autentikasi', require('./routes/autentikasiRoutes'));

  if (pasangRuteTambahan) pasangRuteTambahan(app);

  // Penangan galat terakhir: pesan umum ke pengguna, rincian hanya di log.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('Galat server:', err.message);
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server.' });
  });

  return app;
}

module.exports = { buatApp, NAMA_COOKIE_SESI };
