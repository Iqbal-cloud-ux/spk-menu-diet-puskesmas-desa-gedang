// MenuRepository: membaca menu beserta waktu makan dan alergennya.
// Bentuk hasil memenuhi masukan saringMenu, validasiMenu, rankingMabac,
// dan susunJadwal sekaligus.
// Parameter db boleh diganti (koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Sembilan kolom gizi (DECIMAL, dibaca sebagai teks oleh mysql2).
const KOLOM_GIZI = [
  ['kalori', 'kalori'],
  ['karbohidrat', 'karbohidrat'],
  ['protein', 'protein'],
  ['lemak', 'lemak'],
  ['serat', 'serat'],
  ['natrium', 'natrium'],
  ['gula', 'gula'],
  ['lemak_jenuh', 'lemakJenuh'],
  ['purin', 'purin'],
];

// Mengelompokkan baris penghubung menjadi Map idMenu -> [id lain].
function kelompokkan(baris, kolomId) {
  const hasil = new Map();
  for (const b of baris) {
    if (!hasil.has(b.id_menu)) hasil.set(b.id_menu, []);
    hasil.get(b.id_menu).push(b[kolomId]);
  }
  return hasil;
}

// Semua menu aktif. Tiap menu membawa waktuMakanIds dan alergenIds
// (daftar kosong bila tidak ada). Orkestrasi memilah menu per waktu makan
// dengan menu.waktuMakanIds.includes(idWaktuMakan).
// aktif diubah dengan Boolean() karena mysql2 mengembalikan 1/0, sedangkan
// saringMenu memeriksa aktif === false.
async function ambilMenuAktif(db = pool) {
  const [barisMenu] = await db.query(
    `SELECT id, nama, deskripsi, kalori, karbohidrat, protein, lemak, serat,
            natrium, gula, lemak_jenuh, purin, aktif
       FROM menu
      WHERE aktif = TRUE
      ORDER BY id`
  );
  if (barisMenu.length === 0) return [];

  const [barisWaktu] = await db.query(
    'SELECT id_menu, id_waktu_makan FROM menu_waktu_makan ORDER BY id_menu, id_waktu_makan'
  );
  const [barisAlergen] = await db.query(
    'SELECT id_menu, id_alergen FROM menu_alergen ORDER BY id_menu, id_alergen'
  );
  const waktuPerMenu = kelompokkan(barisWaktu, 'id_waktu_makan');
  const alergenPerMenu = kelompokkan(barisAlergen, 'id_alergen');

  return barisMenu.map((b) => {
    const menu = { id: b.id, nama: b.nama, deskripsi: b.deskripsi ?? null };
    for (const [kolom, kunci] of KOLOM_GIZI) menu[kunci] = Number(b[kolom]);
    menu.aktif = Boolean(b.aktif);
    menu.waktuMakanIds = waktuPerMenu.get(b.id) || [];
    menu.alergenIds = alergenPerMenu.get(b.id) || [];
    return menu;
  });
}

module.exports = { ambilMenuAktif };
