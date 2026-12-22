// ParameterSistemRepository: membaca tabel parameter_sistem.
// Isinya koefisien Harris-Benedict, toleransi validasi, dan ambang minimal menu
// (diisi pengembang lewat seeder, tidak diubah lewat antarmuka).
// Parameter db boleh diganti (misalnya koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Mengembalikan daftar { id, kunci, nilai, keterangan }.
// nilai diubah dengan Number() karena mysql2 mengembalikan DECIMAL sebagai teks.
// Untuk objek { kunci: nilai }, pakai petakanParameter di targetGiziService.
async function ambilSemuaParameter(db = pool) {
  const [baris] = await db.query(
    'SELECT id, kunci, nilai, keterangan FROM parameter_sistem ORDER BY id'
  );
  return baris.map((b) => ({
    id: b.id,
    kunci: b.kunci,
    nilai: Number(b.nilai),
    keterangan: b.keterangan,
  }));
}

module.exports = { ambilSemuaParameter };
