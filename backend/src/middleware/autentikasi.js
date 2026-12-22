// Middleware autentikasi dan hak akses.
// Repository pengguna diambil dari req.app.locals.repoPengguna (dipasang di
// app.js), sehingga pengujian dapat memakai repository tiruan.

const { bolehAkses } = require('../services/autentikasiService');

// Wajib sudah masuk. Akun diperiksa ulang ke database pada setiap permintaan,
// sehingga akun yang dinonaktifkan kepala gizi langsung terputus (KF-17).
async function wajibMasuk(req, res, next) {
  const idPengguna = req.session && req.session.idPengguna;
  if (!idPengguna) {
    return res.status(401).json({ pesan: 'Silakan masuk terlebih dahulu.' });
  }
  const pengguna = await req.app.locals.repoPengguna.ambilPenggunaById(idPengguna);
  if (!pengguna || !pengguna.aktif) {
    await new Promise((selesai) => req.session.destroy(() => selesai()));
    return res.status(401).json({ pesan: 'Sesi tidak berlaku. Silakan masuk kembali.' });
  }
  req.pengguna = pengguna;
  return next();
}

// Wajib memiliki peran tertentu. Dipasang SETELAH wajibMasuk.
// Kepala gizi mewarisi semua hak ahli gizi (bolehAkses).
function wajibPeran(peranDibutuhkan) {
  return function periksaPeran(req, res, next) {
    if (!req.pengguna || !bolehAkses(req.pengguna.peran, peranDibutuhkan)) {
      return res.status(403).json({ pesan: 'Anda tidak memiliki akses ke fitur ini.' });
    }
    return next();
  };
}

module.exports = { wajibMasuk, wajibPeran };
