// KombinasiRepository: membaca data per kombinasi penyakit.
//   - bobot_kriteria + kriteria  (bobot BWM, diisi pengembang)
//   - target_gizi_kombinasi      (komposisi makro dan serat harian)
// Data dikembalikan apa adanya. Pengubahan bobot ke bentuk rankingMabac
// ([{ kunci, bobot }]) dan pemeriksaan jumlah bobot dikerjakan BWMService.
// Parameter db boleh diganti (koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Bobot lima kriteria untuk satu kombinasi, terurut menurut id kriteria.
// Hasil [] bila kombinasi itu belum punya bobot.
async function ambilBobotKombinasi(idKombinasi, db = pool) {
  const [baris] = await db.query(
    `SELECT bk.id_kriteria, k.nama AS nama_kriteria, k.satuan, bk.bobot
       FROM bobot_kriteria bk
       JOIN kriteria k ON k.id = bk.id_kriteria
      WHERE bk.id_kombinasi_penyakit = ?
      ORDER BY bk.id_kriteria`,
    [idKombinasi]
  );
  return baris.map((b) => ({
    idKriteria: b.id_kriteria,
    namaKriteria: b.nama_kriteria,
    satuan: b.satuan,
    bobot: Number(b.bobot),
  }));
}

// Komposisi target gizi satu kombinasi, dengan nama properti yang sama
// dengan masukan komposisi pada hitungTargetGizi.
// Hasil null bila kombinasi itu belum punya target (orkestrasi yang memutuskan
// pesan galatnya).
async function ambilTargetGiziKombinasi(idKombinasi, db = pool) {
  const [baris] = await db.query(
    `SELECT id_kombinasi_penyakit, persen_karbohidrat, persen_protein,
            persen_lemak, serat_gram
       FROM target_gizi_kombinasi
      WHERE id_kombinasi_penyakit = ?`,
    [idKombinasi]
  );
  if (baris.length === 0) return null;
  const b = baris[0];
  return {
    idKombinasiPenyakit: b.id_kombinasi_penyakit,
    persenKarbohidrat: Number(b.persen_karbohidrat),
    persenProtein: Number(b.persen_protein),
    persenLemak: Number(b.persen_lemak),
    seratGram: Number(b.serat_gram),
  };
}

module.exports = { ambilBobotKombinasi, ambilTargetGiziKombinasi };
