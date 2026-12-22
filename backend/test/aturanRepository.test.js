const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ambilAmbangKondisi,
  ambilDetailKombinasi,
  ambilBatasPantangan,
  ambilPenyakit,
} = require('../src/repositories/aturanRepository');

// Objek tiruan pengganti pool. Mencatat setiap panggilan query agar SQL dan
// parameternya bisa diperiksa, lalu mengembalikan [baris, kolom] seperti mysql2.
function dbTiruan(baris) {
  const panggilan = [];
  return {
    panggilan,
    query: async (sql, params) => {
      panggilan.push({ sql, params });
      return [baris, []];
    },
  };
}

test('ambang kondisi: kolom dipetakan, nilai jadi angka, jenis kelamin kosong tetap null', async () => {
  const db = dbTiruan([
    { id: 1, id_penyakit: 1, kode_parameter: 'td_sistolik', operator: '>=', nilai: '140.0', jenis_kelamin: null },
    { id: 6, id_penyakit: 4, kode_parameter: 'asam_urat', operator: '>', nilai: '7.0', jenis_kelamin: 'L' },
  ]);
  assert.deepEqual(await ambilAmbangKondisi(db), [
    { id: 1, idPenyakit: 1, kodeParameter: 'td_sistolik', operator: '>=', nilai: 140, jenisKelamin: null },
    { id: 6, idPenyakit: 4, kodeParameter: 'asam_urat', operator: '>', nilai: 7, jenisKelamin: 'L' },
  ]);
});

test('detail kombinasi dipetakan ke bentuk cariKombinasi', async () => {
  const db = dbTiruan([
    { id_kombinasi_penyakit: 5, id_penyakit: 1 },
    { id_kombinasi_penyakit: 5, id_penyakit: 2 },
  ]);
  assert.deepEqual(await ambilDetailKombinasi(db), [
    { idKombinasiPenyakit: 5, idPenyakit: 1 },
    { idKombinasiPenyakit: 5, idPenyakit: 2 },
  ]);
});

test('batas pantangan: daftar id dikirim sebagai parameter dan nilai jadi angka', async () => {
  const db = dbTiruan([
    { id: 1, id_penyakit: 1, kode_zat: 'natrium', nilai: '2000.00', basis: 'per_hari' },
    { id: 3, id_penyakit: 3, kode_zat: 'gula', nilai: '10.00', basis: 'persen_energi' },
  ]);
  const hasil = await ambilBatasPantangan([1, 3], db);
  assert.deepEqual(hasil, [
    { id: 1, idPenyakit: 1, kodeZat: 'natrium', nilai: 2000, basis: 'per_hari' },
    { id: 3, idPenyakit: 3, kodeZat: 'gula', nilai: 10, basis: 'persen_energi' },
  ]);
  // id tidak digabung ke teks SQL, tetapi lewat placeholder ?
  assert.match(db.panggilan[0].sql, /IN \(\?\)/);
  assert.deepEqual(db.panggilan[0].params, [[1, 3]]);
});

test('batas pantangan: daftar id kosong tidak menjalankan query', async () => {
  const db = dbTiruan([]);
  assert.deepEqual(await ambilBatasPantangan([], db), []);
  assert.deepEqual(await ambilBatasPantangan(undefined, db), []);
  assert.equal(db.panggilan.length, 0);
});

test('penyakit: tanpa daftar id mengambil semua, dengan daftar id memakai parameter', async () => {
  const baris = [{ id: 1, nama: 'Hipertensi', kode_diet: 'RG', nama_diet: 'Rendah Garam' }];
  const semua = dbTiruan(baris);
  assert.deepEqual(await ambilPenyakit(undefined, semua), [
    { id: 1, nama: 'Hipertensi', kodeDiet: 'RG', namaDiet: 'Rendah Garam' },
  ]);
  assert.equal(semua.panggilan[0].params, undefined);

  const sebagian = dbTiruan(baris);
  await ambilPenyakit([1], sebagian);
  assert.match(sebagian.panggilan[0].sql, /IN \(\?\)/);
  assert.deepEqual(sebagian.panggilan[0].params, [[1]]);
});

test('penyakit: daftar id kosong tidak menjalankan query', async () => {
  const db = dbTiruan([]);
  assert.deepEqual(await ambilPenyakit([], db), []);
  assert.equal(db.panggilan.length, 0);
});
