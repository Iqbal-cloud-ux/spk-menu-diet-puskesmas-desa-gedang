const test = require('node:test');
const assert = require('node:assert/strict');
const { ambilMenuAktif } = require('../src/repositories/menuRepository');

// Objek tiruan pengganti pool. Mengembalikan baris menurut tabel yang
// disebut di SQL, dan mencatat jumlah panggilan.
function dbTiruan({ menu = [], waktu = [], alergen = [] }) {
  const panggilan = [];
  return {
    panggilan,
    query: async (sql) => {
      panggilan.push(sql);
      if (sql.includes('FROM menu_waktu_makan')) return [waktu, []];
      if (sql.includes('FROM menu_alergen')) return [alergen, []];
      return [menu, []];
    },
  };
}

// Baris menu fiktif seperti yang dikembalikan mysql2 (DECIMAL berupa teks, aktif 1).
const barisMenu = (id) => ({
  id, nama: `Menu ${id}`, deskripsi: null,
  kalori: '450.00', karbohidrat: '60.50', protein: '20.00', lemak: '12.00', serat: '5.00',
  natrium: '600.00', gula: '8.00', lemak_jenuh: '3.50', purin: '40.00', aktif: 1,
});

test('kolom gizi jadi angka, aktif jadi boolean, nama kolom camelCase', async () => {
  const db = dbTiruan({ menu: [barisMenu(1)], waktu: [{ id_menu: 1, id_waktu_makan: 1 }] });
  const [m] = await ambilMenuAktif(db);
  assert.deepEqual(m, {
    id: 1, nama: 'Menu 1', deskripsi: null,
    kalori: 450, karbohidrat: 60.5, protein: 20, lemak: 12, serat: 5,
    natrium: 600, gula: 8, lemakJenuh: 3.5, purin: 40,
    aktif: true, waktuMakanIds: [1], alergenIds: [],
  });
});

test('waktu makan dan alergen dikelompokkan ke menu yang benar', async () => {
  const db = dbTiruan({
    menu: [barisMenu(1), barisMenu(2)],
    waktu: [
      { id_menu: 1, id_waktu_makan: 1 },
      { id_menu: 1, id_waktu_makan: 5 },
      { id_menu: 2, id_waktu_makan: 3 },
    ],
    alergen: [
      { id_menu: 2, id_alergen: 1 },
      { id_menu: 2, id_alergen: 5 },
    ],
  });
  const [m1, m2] = await ambilMenuAktif(db);
  assert.deepEqual(m1.waktuMakanIds, [1, 5]);
  assert.deepEqual(m1.alergenIds, []);
  assert.deepEqual(m2.waktuMakanIds, [3]);
  assert.deepEqual(m2.alergenIds, [1, 5]);
});

test('menu tanpa waktu makan mendapat daftar kosong, bukan undefined', async () => {
  const [m] = await ambilMenuAktif(dbTiruan({ menu: [barisMenu(7)] }));
  assert.deepEqual(m.waktuMakanIds, []);
  assert.deepEqual(m.alergenIds, []);
});

test('tidak ada menu aktif: hasil kosong tanpa query tambahan', async () => {
  const db = dbTiruan({});
  assert.deepEqual(await ambilMenuAktif(db), []);
  assert.equal(db.panggilan.length, 1);
  assert.match(db.panggilan[0], /WHERE aktif = TRUE/);
});
