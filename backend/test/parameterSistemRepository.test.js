const test = require('node:test');
const assert = require('node:assert/strict');
const { ambilSemuaParameter } = require('../src/repositories/parameterSistemRepository');

// Objek tiruan pengganti pool: query mengembalikan [baris, kolom] seperti mysql2.
const dbTiruan = (baris) => ({
  query: async () => [baris, []],
});

test('nilai DECIMAL berupa teks dibaca sebagai angka dan kolom dipetakan', async () => {
  const db = dbTiruan([
    { id: 1, kunci: 'hb_pria_konstanta', nilai: '88.362000', keterangan: 'konstanta pria' },
    { id: 10, kunci: 'toleransi_waktu_makan_persen', nilai: '15.000000', keterangan: null },
  ]);
  const hasil = await ambilSemuaParameter(db);
  assert.deepEqual(hasil, [
    { id: 1, kunci: 'hb_pria_konstanta', nilai: 88.362, keterangan: 'konstanta pria' },
    { id: 10, kunci: 'toleransi_waktu_makan_persen', nilai: 15, keterangan: null },
  ]);
  assert.equal(typeof hasil[0].nilai, 'number');
});

test('tabel kosong menghasilkan daftar kosong', async () => {
  assert.deepEqual(await ambilSemuaParameter(dbTiruan([])), []);
});

test('galat dari database diteruskan', async () => {
  const db = { query: async () => { throw new Error('koneksi terputus'); } };
  await assert.rejects(() => ambilSemuaParameter(db), /koneksi terputus/);
});
