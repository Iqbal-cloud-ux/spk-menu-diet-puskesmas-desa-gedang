// PenggunaRepository: membaca dan menambah akun pengguna (ahli gizi, kepala gizi).
// Kolom password hanya berisi hash bcrypt, tidak pernah teks asli.
// Hash kata sandi HANYA dikembalikan oleh ambilPenggunaByUsername (untuk login).
// Parameter db boleh diganti (koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Bentuk pengguna tanpa kata sandi. aktif diubah dengan Boolean() karena
// mysql2 mengembalikan kolom boolean sebagai 1/0.
function petakanPengguna(b) {
  return { id: b.id, nama: b.nama, username: b.username, peran: b.peran, aktif: Boolean(b.aktif) };
}

// Untuk login: menyertakan hashKataSandi. Hasil null bila username tidak ada.
async function ambilPenggunaByUsername(username, db = pool) {
  const [baris] = await db.query(
    'SELECT id, nama, username, password, peran, aktif FROM pengguna WHERE username = ?',
    [username]
  );
  if (baris.length === 0) return null;
  return { ...petakanPengguna(baris[0]), hashKataSandi: baris[0].password };
}

// Untuk sesi dan tampilan: TANPA kata sandi. Hasil null bila id tidak ada.
async function ambilPenggunaById(id, db = pool) {
  const [baris] = await db.query(
    'SELECT id, nama, username, peran, aktif FROM pengguna WHERE id = ?',
    [id]
  );
  return baris.length === 0 ? null : petakanPengguna(baris[0]);
}

// Menambah akun. hashKataSandi wajib sudah di-hash (bcrypt) oleh pemanggil.
// Mengembalikan id akun baru. Username ganda ditolak database (ER_DUP_ENTRY).
async function buatPengguna({ nama, username, hashKataSandi, peran }, db = pool) {
  const [hasil] = await db.query(
    'INSERT INTO pengguna (nama, username, password, peran, aktif) VALUES (?, ?, ?, ?, TRUE)',
    [nama, username, hashKataSandi, peran]
  );
  return hasil.insertId;
}

module.exports = { ambilPenggunaByUsername, ambilPenggunaById, buatPengguna };
