const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ambilBobotKombinasi,
  ambilTargetGiziKombinasi,
} = require('../src/repositories/kombinasiRepository');

// Objek tiruan pengganti pool. Mencatat SQL dan parameter, lalu
// mengembalikan [baris, kolom] seperti mysql2.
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

test('bobot: kolom dipetakan, bobot jadi angka, id kombinasi lewat parameter', async () => {
  const db = dbTiruan([
    { id_kriteria: 1, nama_kriteria: 'Kalori', satuan: 'kkal', bobot: '0.20000' },
    { id_kriteria: 4, nama_kriteria: 'Lemak', satuan: 'g', bobot: '0.40000' },
  ]);
  assert.deepEqual(await ambilBobotKombinasi(7, db), [
    { idKriteria: 1, namaKriteria: 'Kalori', satuan: 'kkal', bobot: 0.2 },
    { idKriteria: 4, namaKriteria: 'Lemak', satuan: 'g', bobot: 0.4 },
  ]);
  assert.match(db.panggilan[0].sql, /id_kombinasi_penyakit = \?/);
  assert.deepEqual(db.panggilan[0].params, [7]);
});

test('bobot: kombinasi tanpa bobot menghasilkan daftar kosong', async () => {
  assert.deepEqual(await ambilBobotKombinasi(99, dbTiruan([])), []);
});

test('target gizi: kolom dipetakan ke bentuk komposisi hitungTargetGizi', async () => {
  const db = dbTiruan([{
    id_kombinasi_penyakit: 7, persen_karbohidrat: '55.00', persen_protein: '20.00',
    persen_lemak: '25.00', serat_gram: '25.0',
  }]);
  assert.deepEqual(await ambilTargetGiziKombinasi(7, db), {
    idKombinasiPenyakit: 7, persenKarbohidrat: 55, persenProtein: 20, persenLemak: 25, seratGram: 25,
  });
  assert.deepEqual(db.panggilan[0].params, [7]);
});

test('target gizi: kombinasi tanpa target menghasilkan null', async () => {
  assert.equal(await ambilTargetGiziKombinasi(99, dbTiruan([])), null);
});
