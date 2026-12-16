const test = require('node:test');
const assert = require('node:assert/strict');
const { susunJadwal } = require('../src/services/jadwalService');

// Satu waktu makan dengan n menu berurut; idAwal membuat id antarwaktu makan berbeda
const waktu = (id, n, idAwal = id * 100) => ({
  waktuMakanId: id,
  nama: `W${id}`,
  ranking: Array.from({ length: n }, (_, i) => ({
    menu: { id: idAwal + i + 1, nama: `M${idAwal + i + 1}` },
    peringkat: i + 1,
  })),
});
const limaWaktu = (n = 7) => [1, 2, 3, 4, 5].map((id) => waktu(id, n));

test('jadwal berisi 7 hari dan 5 slot per hari', () => {
  const h = susunJadwal(limaWaktu());
  assert.equal(h.hari.length, 7);
  h.hari.forEach((hari, i) => {
    assert.equal(hari.hari, i + 1);
    assert.equal(hari.slot.length, 5);
  });
});

test('offset otomatis untuk 5 waktu makan x 7 menu adalah 0,1,2,4,5 dengan selisih 6', () => {
  const h = susunJadwal(limaWaktu());
  assert.deepEqual(h.offset, { 1: 0, 2: 1, 3: 2, 4: 4, 5: 5 });
  assert.equal(h.selisihTotalPeringkat, 6);
  assert.deepEqual(h.peringatan, []);
});

test('total peringkat tiap hari sesuai jumlah peringkat slotnya', () => {
  const h = susunJadwal(limaWaktu());
  h.hari.forEach((hari) => {
    const jumlah = hari.slot.reduce((s, x) => s + x.peringkat, 0);
    assert.equal(hari.totalPeringkat, jumlah);
  });
});

test('selisih yang dipilih tidak lebih buruk dari tanpa rotasi bergeser', () => {
  // Tanpa pergeseran (semua offset 0) total harian 5,10,15,...: selisih 30
  const h = susunJadwal(limaWaktu());
  assert.ok(h.selisihTotalPeringkat < 30);
});

test('setiap menu tampil tepat sekali dalam 7 hari pada tiap waktu makan', () => {
  const h = susunJadwal(limaWaktu());
  for (const id of [1, 2, 3, 4, 5]) {
    const dipakai = h.hari.map((x) => x.slot.find((s) => s.waktuMakanId === id).menu.id);
    assert.equal(new Set(dipakai).size, 7);
  }
});

test('menu yang sama tidak muncul dua kali pada satu hari bila bisa dihindari', () => {
  // dua waktu makan berbagi daftar menu yang sama
  const sama = [waktu(1, 7, 0), waktu(2, 7, 0)];
  const h = susunJadwal(sama);
  h.hari.forEach((hari) => {
    const ids = hari.slot.map((s) => s.menu.id);
    assert.equal(new Set(ids).size, ids.length);
  });
  assert.deepEqual(h.peringatan, []);
});

test('bila bentrok tak terhindarkan, jadwal tetap dibuat dengan peringatan', () => {
  // satu-satunya menu dipakai dua waktu makan
  const h = susunJadwal([waktu(1, 1, 0), waktu(2, 1, 0)], { ambangMinimalMenu: 1 });
  assert.equal(h.hari.length, 7);
  assert.ok(h.peringatan.some((p) => /muncul 2 kali pada hari ke-1/.test(p)));
});

test('menu kurang dari 7: menu berulang dan ada peringatan', () => {
  const h = susunJadwal([waktu(1, 3), waktu(2, 7), waktu(3, 7), waktu(4, 7), waktu(5, 7)]);
  assert.equal(h.hari.length, 7);
  assert.ok(h.peringatan.some((p) => /W1 hanya punya 3 menu/.test(p)));
  const idW1 = h.hari.map((x) => x.slot[0].menu.id);
  assert.equal(new Set(idW1).size, 3);
});

test('menu lebih dari 7: hanya 7 teratas yang dipakai', () => {
  const h = susunJadwal([waktu(1, 12), waktu(2, 7), waktu(3, 7), waktu(4, 7), waktu(5, 7)]);
  h.hari.forEach((hari) => assert.ok(hari.slot[0].peringkat <= 7));
});

test('hasil selalu sama untuk masukan yang sama', () => {
  assert.deepEqual(susunJadwal(limaWaktu()), susunJadwal(limaWaktu()));
});

test('waktu makan tanpa menu atau daftar kosong ditolak', () => {
  assert.throws(() => susunJadwal([]), /tidak boleh kosong/);
  const kosong = [{ waktuMakanId: 1, nama: 'Sarapan', ranking: [] }];
  assert.throws(() => susunJadwal(kosong), /Tidak ada menu yang lolos untuk waktu makan Sarapan/);
});