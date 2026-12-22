// Controller autentikasi: masuk, keluar, dan data pengguna yang sedang masuk.
// Tidak berisi aturan: verifikasi ada di autentikasiService, data di repository.

const { verifikasiLogin } = require('../services/autentikasiService');

const PESAN_GAGAL_MASUK = 'Username atau kata sandi salah.';

// Membungkus fungsi sesi berbasis callback menjadi Promise.
const janji = (fungsi) => new Promise((selesai, gagal) => fungsi((err) => (err ? gagal(err) : selesai())));

// POST /api/autentikasi/masuk  { username, kataSandi }
async function masuk(req, res) {
  const { username, kataSandi } = req.body || {};
  if (typeof username !== 'string' || typeof kataSandi !== 'string' ||
      username.trim() === '' || kataSandi === '') {
    return res.status(400).json({ pesan: 'Username dan kata sandi wajib diisi.' });
  }

  const akun = await req.app.locals.repoPengguna.ambilPenggunaByUsername(username.trim().toLowerCase());
  const pengguna = await verifikasiLogin(akun, kataSandi);
  // Satu pesan yang sama untuk username tidak ada, sandi salah, atau akun nonaktif.
  if (!pengguna) return res.status(401).json({ pesan: PESAN_GAGAL_MASUK });

  // Sesi dibuat baru agar nomor sesi lama tidak bisa dibajak (session fixation).
  await janji((cb) => req.session.regenerate(cb));
  req.session.idPengguna = pengguna.id;
  await janji((cb) => req.session.save(cb));
  return res.json({ pengguna });
}

// POST /api/autentikasi/keluar  (sesi dihapus di server)
async function keluar(req, res) {
  if (req.session) await janji((cb) => req.session.destroy(cb));
  res.clearCookie(req.app.locals.namaCookieSesi);
  return res.json({ pesan: 'Anda sudah keluar.' });
}

// GET /api/autentikasi/saya  (setelah wajibMasuk)
function saya(req, res) {
  return res.json({ pengguna: req.pengguna });
}

module.exports = { masuk, keluar, saya, PESAN_GAGAL_MASUK };
