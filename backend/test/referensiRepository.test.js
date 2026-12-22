const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ambilWaktuMakan,
  ambilTingkatAktivitas,
  ambilAlergen,
} = require('../src/repositories/referensiRepository');

// Objek tiruan pengganti pool: query mengembalikan [baris, kolom] seperti mysql2.
const dbTiruan = (baris) => ({ query: async () => [baris, []] });

test('waktu makan: persen energi jadi angka dan kolom dipetakan', async () => {
  const db = dbTiruan([
    { id: 1, nama: 'Sarapan', urutan: 1, persen_energi: '25.00' },
    { id: 2, nama: 'Selingan Pagi', urutan: 2, persen_energi: '10.00' },
  ]);
  assert.deepEqual(await ambilWaktuMakan(db), [
    { id: 1, nama: 'Sarapan', urutan: 1, persenEnergi: 25 },
    { id: 2, nama: 'Selingan Pagi', urutan: 2, persenEnergi: 10 },
  ]);
});

test('tingkat aktivitas: pengali dan batas porsi yang terisi jadi angka', async () => {
  const db = dbTiruan([
    { id: 2, nama: 'Sedang', pengali: '1.550', batas_pengurangan_porsi_persen: '20.00' },
  ]);
  assert.deepEqual(await ambilTingkatAktivitas(db), [
    { id: 2, nama: 'Sedang', pengali: 1.55, batasPenguranganPorsiPersen: 20 },
  ]);
});

test('tingkat aktivitas: batas porsi yang kosong tetap null, bukan 0', async () => {
  const db = dbTiruan([
    { id: 1, nama: 'Rendah', pengali: '1.375', batas_pengurangan_porsi_persen: null },
  ]);
  const [hasil] = await ambilTingkatAktivitas(db);
  assert.equal(hasil.batasPenguranganPorsiPersen, null);
  assert.equal(hasil.pengali, 1.375);
});

test('alergen dipetakan ke { id, nama }', async () => {
  const db = dbTiruan([{ id: 1, nama: 'Telur' }, { id: 2, nama: 'Susu sapi' }]);
  assert.deepEqual(await ambilAlergen(db), [
    { id: 1, nama: 'Telur' },
    { id: 2, nama: 'Susu sapi' },
  ]);
});
