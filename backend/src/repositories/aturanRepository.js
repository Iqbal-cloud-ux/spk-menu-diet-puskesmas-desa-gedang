// AturanRepository: membaca aturan Rule-Based dan data penyakit.
//   - ambang_kondisi + parameter_biokimia  (lapis 1, tentukanPenyakit)
//   - kombinasi_penyakit_detail            (cariKombinasi)
//   - batas_pantangan + zat_gizi           (lapis 2, hitungBatasWaktuMakan)
//   - penyakit                             (tampilan kondisi terdeteksi)
// Bentuk hasil disamakan dengan masukan yang diharapkan ruleBasedService.
// Parameter db boleh diganti (koneksi transaksi atau objek tiruan saat
// pengujian). Bawaannya pool dari config/database.js.

const pool = require('../config/database');

// Aturan ambang biokimia. kodeParameter diambil dari parameter_biokimia.kode
// (contoh 'td_sistolik') karena tentukanPenyakit mencocokkan lewat kode itu.
// jenisKelamin kosong (null) berarti aturan berlaku untuk semua.
async function ambilAmbangKondisi(db = pool) {
  const [baris] = await db.query(
    `SELECT ak.id, ak.id_penyakit, pb.kode AS kode_parameter,
            ak.operator, ak.nilai, ak.jenis_kelamin
       FROM ambang_kondisi ak
       JOIN parameter_biokimia pb ON pb.id = ak.id_parameter_biokimia
      ORDER BY ak.id`
  );
  return baris.map((b) => ({
    id: b.id,
    idPenyakit: b.id_penyakit,
    kodeParameter: b.kode_parameter,
    operator: b.operator,
    nilai: Number(b.nilai),
    jenisKelamin: b.jenis_kelamin ?? null,
  }));
}

// Seluruh isi kombinasi penyakit, untuk cariKombinasi.
async function ambilDetailKombinasi(db = pool) {
  const [baris] = await db.query(
    `SELECT id_kombinasi_penyakit, id_penyakit
       FROM kombinasi_penyakit_detail
      ORDER BY id_kombinasi_penyakit, id_penyakit`
  );
  return baris.map((b) => ({
    idKombinasiPenyakit: b.id_kombinasi_penyakit,
    idPenyakit: b.id_penyakit,
  }));
}

// Batas pantangan hanya untuk penyakit yang terdeteksi.
// kodeZat diambil dari zat_gizi.kode (contoh 'natrium').
// Daftar kosong langsung menghasilkan [] karena IN () kosong adalah galat SQL.
async function ambilBatasPantangan(idPenyakitList, db = pool) {
  if (!Array.isArray(idPenyakitList) || idPenyakitList.length === 0) return [];
  const [baris] = await db.query(
    `SELECT bp.id, bp.id_penyakit, zg.kode AS kode_zat, bp.nilai, bp.basis
       FROM batas_pantangan bp
       JOIN zat_gizi zg ON zg.id = bp.id_zat_gizi
      WHERE bp.id_penyakit IN (?)
      ORDER BY bp.id`,
    [idPenyakitList]
  );
  return baris.map((b) => ({
    id: b.id,
    idPenyakit: b.id_penyakit,
    kodeZat: b.kode_zat,
    nilai: Number(b.nilai),
    basis: b.basis,
  }));
}

// Data penyakit untuk tampilan. Tanpa idList: keempat penyakit.
// idList kosong menghasilkan [].
async function ambilPenyakit(idList, db = pool) {
  let baris;
  if (idList === undefined || idList === null) {
    [baris] = await db.query(
      'SELECT id, nama, kode_diet, nama_diet FROM penyakit ORDER BY id'
    );
  } else {
    if (!Array.isArray(idList) || idList.length === 0) return [];
    [baris] = await db.query(
      'SELECT id, nama, kode_diet, nama_diet FROM penyakit WHERE id IN (?) ORDER BY id',
      [idList]
    );
  }
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    kodeDiet: b.kode_diet,
    namaDiet: b.nama_diet,
  }));
}

module.exports = {
  ambilAmbangKondisi,
  ambilDetailKombinasi,
  ambilBatasPantangan,
  ambilPenyakit,
};
