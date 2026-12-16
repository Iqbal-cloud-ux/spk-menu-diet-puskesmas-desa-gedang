const test = require('node:test');
const assert = require('node:assert/strict');
const { validasiMenu, validasiHarian } = require('../src/services/validasiGiziService');

// Target sarapan: 500 kkal, 68,75 g karbohidrat, 25 g protein, 13,89 g lemak
const target = { kalori: 500, karbohidrat: 68.75, protein: 25, lemak: 13.89 };
const menuPas = { kalori: 500, karbohidrat: 68.75, protein: 25, lemak: 13.89 };

test('menu yang persis sesuai target dinyatakan memadai', () => {
  const h = validasiMenu(menuPas, target, 15);
  assert.equal(h.memadai, true);
  assert.deepEqual(h.peringatan, []);
});

test('selisih di dalam toleransi 15 persen masih memadai', () => {
  const h = validasiMenu({ ...menuPas, kalori: 560 }, target, 15); // +12 persen
  assert.equal(h.memadai, true);
});

test('tepat di batas toleransi masih memadai', () => {
  const h = validasiMenu({ ...menuPas, kalori: 575 }, target, 15); // tepat +15 persen
  assert.equal(h.memadai, true);
  const k = validasiMenu({ ...menuPas, kalori: 425 }, target, 15); // tepat -15 persen
  assert.equal(k.memadai, true);
});

test('melewati toleransi menghasilkan peringatan dengan arah dan besarnya', () => {
  const h = validasiMenu({ ...menuPas, kalori: 400, protein: 30 }, target, 15);
  assert.equal(h.memadai, false);
  assert.equal(h.peringatan.length, 2);
  assert.match(h.peringatan[0], /kalori kurang 20 persen/);
  assert.match(h.peringatan[1], /protein lebih 20 persen/);
});

test('pengurangan porsi menurunkan gizi dan divalidasi ulang', () => {
  // porsi 70 persen: kalori efektif 350 (-30 persen) -> tidak memadai
  const h = validasiMenu({ ...menuPas, persenPorsi: 70 }, target, 15);
  assert.equal(h.memadai, false);
  assert.equal(h.rincian[0].nilai, 350);
  // porsi 90 persen: -10 persen -> masih memadai
  assert.equal(validasiMenu({ ...menuPas, persenPorsi: 90 }, target, 15).memadai, true);
});

test('nilai teks dari database dibaca sebagai angka', () => {
  const teks = { kalori: '500.00', karbohidrat: '68.75', protein: '25.00', lemak: '13.89' };
  assert.equal(validasiMenu(teks, target, '15').memadai, true);
});

test('target nol atau data tidak valid ditolak', () => {
  assert.throws(() => validasiMenu(menuPas, { ...target, protein: 0 }, 15), /lebih besar dari nol/);
  assert.throws(() => validasiMenu({ ...menuPas, lemak: 'x' }, target, 15), /tidak valid/);
});

// Satu hari: lima waktu makan, target harian 2000 kkal
const targetHarian = { kalori: 2000, karbohidrat: 275, protein: 100, lemak: 55.56 };
const hariPas = [
  { kalori: 500, karbohidrat: 68.75, protein: 25, lemak: 13.89 },
  { kalori: 200, karbohidrat: 27.5, protein: 10, lemak: 5.56 },
  { kalori: 600, karbohidrat: 82.5, protein: 30, lemak: 16.67 },
  { kalori: 200, karbohidrat: 27.5, protein: 10, lemak: 5.56 },
  { kalori: 500, karbohidrat: 68.75, protein: 25, lemak: 13.89 },
];

test('jumlah satu hari yang sesuai target harian dinyatakan memadai', () => {
  const h = validasiHarian(hariPas, targetHarian, 10);
  assert.equal(h.memadai, true);
});

test('hari kekurangan energi menghasilkan peringatan harian', () => {
  const kurang = hariPas.map((m) => ({ ...m, kalori: m.kalori * 0.8 }));
  const h = validasiHarian(kurang, targetHarian, 10); // -20 persen
  assert.equal(h.memadai, false);
  assert.match(h.peringatan[0], /kalori kurang 20 persen/);
});

test('toleransi harian lebih ketat dari per waktu makan', () => {
  // +12 persen: lolos toleransi 15 persen, tidak lolos 10 persen
  const lebih = hariPas.map((m) => ({ ...m, kalori: m.kalori * 1.12 }));
  assert.equal(validasiHarian(lebih, targetHarian, 15).memadai, true);
  assert.equal(validasiHarian(lebih, targetHarian, 10).memadai, false);
});

test('porsi dikurangi ikut dihitung dalam total harian', () => {
  const kurangPorsi = hariPas.map((m) => ({ ...m, persenPorsi: 80 }));
  assert.equal(validasiHarian(kurangPorsi, targetHarian, 10).memadai, false);
});