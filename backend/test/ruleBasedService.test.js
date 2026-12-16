const test = require('node:test');
const assert = require('node:assert/strict');
const {
  tentukanPenyakit, cariKombinasi, hitungBatasWaktuMakan, saringMenu,
} = require('../src/services/ruleBasedService');

// Salinan 003_data_sementara.sql (nilai DECIMAL dari mysql2 berupa teks)
const ambang = [
  { idPenyakit: 1, kodeParameter: 'td_sistolik',  operator: '>=', nilai: '140.0', jenisKelamin: null },
  { idPenyakit: 1, kodeParameter: 'td_diastolik', operator: '>=', nilai: '90.0',  jenisKelamin: null },
  { idPenyakit: 2, kodeParameter: 'kolesterol',   operator: '>=', nilai: '200.0', jenisKelamin: null },
  { idPenyakit: 3, kodeParameter: 'gula_darah',   operator: '>=', nilai: '200.0', jenisKelamin: null },
  { idPenyakit: 4, kodeParameter: 'asam_urat',    operator: '>',  nilai: '7.0',   jenisKelamin: 'L' },
  { idPenyakit: 4, kodeParameter: 'asam_urat',    operator: '>',  nilai: '6.0',   jenisKelamin: 'P' },
];
const pria = { jenisKelamin: 'L' };
const wanita = { jenisKelamin: 'P' };

test('hipertensi bila sistolik mencapai ambang', () => {
  const h = tentukanPenyakit(pria, { td_sistolik: 150, td_diastolik: 80 }, ambang);
  assert.deepEqual(h.penyakitIds, [1]);
});

test('hipertensi cukup salah satu angka terpenuhi (ATAU): hanya diastolik tinggi', () => {
  const h = tentukanPenyakit(pria, { td_sistolik: 120, td_diastolik: 95 }, ambang);
  assert.deepEqual(h.penyakitIds, [1]);
});

test('tepat di ambang dihitung terpenuhi untuk >=, tidak untuk >', () => {
  assert.deepEqual(tentukanPenyakit(pria, { td_sistolik: 140 }, ambang).penyakitIds, [1]);
  assert.deepEqual(tentukanPenyakit(pria, { asam_urat: 7.0 }, ambang).penyakitIds, []);
  assert.deepEqual(tentukanPenyakit(pria, { asam_urat: 7.1 }, ambang).penyakitIds, [4]);
});

test('ambang asam urat berbeda menurut jenis kelamin', () => {
  assert.deepEqual(tentukanPenyakit(pria, { asam_urat: 6.5 }, ambang).penyakitIds, []);
  assert.deepEqual(tentukanPenyakit(wanita, { asam_urat: 6.5 }, ambang).penyakitIds, [4]);
});

test('beberapa penyakit sekaligus, hasil terurut', () => {
  const h = tentukanPenyakit(wanita, {
    td_sistolik: 160, kolesterol: 240, gula_darah: 250, asam_urat: 8,
  }, ambang);
  assert.deepEqual(h.penyakitIds, [1, 2, 3, 4]);
});

test('data kosong dilewati, bukan dianggap nol', () => {
  const h = tentukanPenyakit(pria, { td_sistolik: null, kolesterol: undefined, gula_darah: '' }, ambang);
  assert.deepEqual(h.penyakitIds, []);
});

test('nilai teks dari database dibaca sebagai angka', () => {
  const h = tentukanPenyakit(pria, { kolesterol: '215.0' }, ambang);
  assert.deepEqual(h.penyakitIds, [2]);
});

test('alasan mencatat parameter yang memicu', () => {
  const h = tentukanPenyakit(pria, { td_sistolik: 150, td_diastolik: 95 }, ambang);
  assert.equal(h.alasan[1].length, 2);
  assert.equal(h.alasan[1][0].parameter, 'td_sistolik');
});

test('menolak nilai bukan angka dan operator tidak dikenal', () => {
  assert.throws(() => tentukanPenyakit(pria, { kolesterol: 'tinggi' }, ambang), /tidak valid/);
  assert.throws(() => tentukanPenyakit(pria, { kolesterol: 1 },
    [{ idPenyakit: 2, kodeParameter: 'kolesterol', operator: '=>', nilai: '1', jenisKelamin: null }]), /Operator/);
});

// Salinan isi kombinasi_penyakit_detail dari 002_data_referensi.sql (32 baris)
const isiKombinasi = {
  1: [1], 2: [2], 3: [3], 4: [4],
  5: [1, 2], 6: [1, 3], 7: [1, 4], 8: [2, 3], 9: [2, 4], 10: [3, 4],
  11: [1, 2, 3], 12: [1, 2, 4], 13: [1, 3, 4], 14: [2, 3, 4],
  15: [1, 2, 3, 4],
};
const detail = Object.entries(isiKombinasi).flatMap(([id, isi]) =>
  isi.map((idPenyakit) => ({ idKombinasiPenyakit: Number(id), idPenyakit })));

test('kombinasi tunggal dan gabungan ditemukan', () => {
  assert.equal(cariKombinasi([1], detail), 1);
  assert.equal(cariKombinasi([3, 4], detail), 10);
  assert.equal(cariKombinasi([1, 3, 4], detail), 13);
  assert.equal(cariKombinasi([1, 2, 3, 4], detail), 15);
});

test('urutan penyakit tidak memengaruhi hasil', () => {
  assert.equal(cariKombinasi([4, 1, 3], detail), 13);
});

test('seluruh 15 kombinasi dapat dikenali dari isinya', () => {
  for (const [id, isi] of Object.entries(isiKombinasi)) {
    assert.equal(cariKombinasi(isi, detail), Number(id));
  }
});

test('tanpa penyakit terdeteksi, hasilnya null', () => {
  assert.equal(cariKombinasi([], detail), null);
});

test('isi yang tidak punya pasangan kombinasi, hasilnya null', () => {
  assert.equal(cariKombinasi([9], detail), null);
});

// ---------------------------------------------------------------------
// Lapis 2
// ---------------------------------------------------------------------
test('batas per hari dibagi menurut persen energi waktu makan', () => {
  // natrium 2000 mg per hari, sarapan 25 persen -> 500 mg
  const b = hitungBatasWaktuMakan([{ kodeZat: 'natrium', nilai: '2000.00', basis: 'per_hari' }], 25, 500);
  assert.equal(b.natrium, 500);
});

test('batas persen energi diubah ke gram', () => {
  // lemak jenuh 7 persen dari 600 kkal = 42 kkal = 4,667 g (9 kkal per g)
  const b = hitungBatasWaktuMakan([{ kodeZat: 'lemak_jenuh', nilai: '7.00', basis: 'persen_energi' }], 30, 600);
  assert.ok(Math.abs(b.lemak_jenuh - 4.6667) < 0.001);
  // gula 10 persen dari 600 kkal = 60 kkal = 15 g (4 kkal per g)
  const g = hitungBatasWaktuMakan([{ kodeZat: 'gula', nilai: '10.00', basis: 'persen_energi' }], 30, 600);
  assert.equal(g.gula, 15);
});

test('zat yang sama dibatasi dua penyakit: dipakai yang paling ketat', () => {
  const b = hitungBatasWaktuMakan([
    { kodeZat: 'natrium', nilai: 2000, basis: 'per_hari' },
    { kodeZat: 'natrium', nilai: 1500, basis: 'per_hari' },
  ], 20, 400);
  assert.equal(b.natrium, 300);
});

test('basis tidak didukung dan zat tidak dikenal ditolak', () => {
  assert.throws(() => hitungBatasWaktuMakan([{ kodeZat: 'natrium', nilai: 1, basis: 'per_100_g' }], 25, 500), /belum didukung/);
  assert.throws(() => hitungBatasWaktuMakan([{ kodeZat: 'purin', nilai: 1, basis: 'persen_energi' }], 25, 500), /tidak berlaku/);
  assert.throws(() => hitungBatasWaktuMakan([{ kodeZat: 'kalium', nilai: 1, basis: 'per_hari' }], 25, 500), /tidak dikenal/);
});

const menuA = { id: 1, nama: 'Nasi tim ayam', natrium: 300, gula: 5, lemakJenuh: 3, purin: 80, alergenIds: [], aktif: true };
const menuB = { id: 2, nama: 'Ikan asin goreng', natrium: 900, gula: 2, lemakJenuh: 4, purin: 120, alergenIds: [5], aktif: true };
const menuC = { id: 3, nama: 'Bubur kacang hijau', natrium: 100, gula: 30, lemakJenuh: 2, purin: 60, alergenIds: [], aktif: true };

test('menu yang melebihi batas disaring dan alasannya dicatat', () => {
  const h = saringMenu([menuA, menuB], { natrium: 500 }, []);
  assert.deepEqual(h.lolos.map((m) => m.id), [1]);
  assert.equal(h.tereliminasi[0].menu.id, 2);
  assert.match(h.tereliminasi[0].alasan[0], /natrium 900 melebihi batas 500/);
});

test('nilai tepat di batas masih lolos', () => {
  const h = saringMenu([{ ...menuA, natrium: 500 }], { natrium: 500 }, []);
  assert.equal(h.lolos.length, 1);
});

test('menu beralergen pasien disaring walau gizinya lolos', () => {
  const h = saringMenu([menuB], {}, [5]);
  assert.equal(h.lolos.length, 0);
  assert.match(h.tereliminasi[0].alasan[0], /alergen 5/);
});

test('menu nonaktif tidak lolos', () => {
  const h = saringMenu([{ ...menuA, aktif: false }], {}, []);
  assert.equal(h.lolos.length, 0);
});

test('tanpa pantangan dan alergi semua menu aktif lolos', () => {
  const h = saringMenu([menuA, menuB, menuC], {}, []);
  assert.equal(h.lolos.length, 3);
});

test('beberapa pantangan sekaligus (hipertensi dan diabetes)', () => {
  const batas = { natrium: 500, gula: 15 };
  const h = saringMenu([menuA, menuB, menuC], batas, []);
  assert.deepEqual(h.lolos.map((m) => m.id), [1]);
  assert.equal(h.tereliminasi.length, 2);
});

test('nilai teks dari database dibaca sebagai angka', () => {
  const h = saringMenu([{ ...menuA, natrium: '300.00' }], { natrium: 500 }, []);
  assert.equal(h.lolos.length, 1);
});