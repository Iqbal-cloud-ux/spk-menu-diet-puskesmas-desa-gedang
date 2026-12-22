// ReferensiRepository: membaca data pendukung yang diisi pengembang.
//   - waktu_makan        (hitungTargetGizi, penyusunan jadwal)
//   - tingkat_aktivitas  (pengali kalori, batas pengurangan porsi)
//   - alergen            (pilihan alergi di form konsultasi)
// Parameter db boleh diganti (koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Number() untuk kolom yang boleh kosong: null tetap null.
// Number(null) bernilai 0, jadi tanpa ini kolom kosong terbaca sebagai 0.
function angkaAtauNull(nilai) {
  return nilai === null || nilai === undefined ? null : Number(nilai);
}

// Lima waktu makan, terurut menurut kolom urutan.
async function ambilWaktuMakan(db = pool) {
  const [baris] = await db.query(
    'SELECT id, nama, urutan, persen_energi FROM waktu_makan ORDER BY urutan'
  );
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    urutan: b.urutan,
    persenEnergi: Number(b.persen_energi),
  }));
}

// Tingkat aktivitas. batasPenguranganPorsiPersen bernilai null selama belum
// diisi ahli gizi (pertanyaan terbuka), bukan 0.
async function ambilTingkatAktivitas(db = pool) {
  const [baris] = await db.query(
    `SELECT id, nama, pengali, batas_pengurangan_porsi_persen
       FROM tingkat_aktivitas
      ORDER BY id`
  );
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    pengali: Number(b.pengali),
    batasPenguranganPorsiPersen: angkaAtauNull(b.batas_pengurangan_porsi_persen),
  }));
}

// Daftar alergen baku.
async function ambilAlergen(db = pool) {
  const [baris] = await db.query('SELECT id, nama FROM alergen ORDER BY id');
  return baris.map((b) => ({ id: b.id, nama: b.nama }));
}

module.exports = { ambilWaktuMakan, ambilTingkatAktivitas, ambilAlergen };
