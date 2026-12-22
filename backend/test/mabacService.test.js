const test = require('node:test');
const assert = require('node:assert/strict');
const { rankingMabac, hitungSkorKedekatan } = require('../src/services/mabacService');

const kriteria = [
  { kunci: 'kalori', bobot: 0.2 },
  { kunci: 'karbohidrat', bobot: 0.2 },
  { kunci: 'protein', bobot: 0.2 },
  { kunci: 'lemak', bobot: 0.2 },
  { kunci: 'serat', bobot: 0.2 },
];
const target = { kalori: 500, karbohidrat: 70, protein: 25, lemak: 14, serat: 6 };
const menu = (id, k = 500, kb = 70, p = 25, l = 14, s = 6) =>
  ({ id, nama: `Menu ${id}`, kalori: k, karbohidrat: kb, protein: p, lemak: l, serat: s });

test('skor kedekatan: persis target bernilai 1, makin jauh makin kecil', () => {
  assert.deepEqual(hitungSkorKedekatan(menu(1), kriteria, target), [1, 1, 1, 1, 1]);
  const s = hitungSkorKedekatan(menu(2, 400), kriteria, target); // 20 persen di bawah
  assert.ok(Math.abs(s[0] - 0.8) < 1e-9);
});

test('skor kedekatan tidak pernah negatif', () => {
  const s = hitungSkorKedekatan(menu(3, 2000), kriteria, target); // jauh di atas
  assert.equal(s[0], 0);
});

test('menu paling dekat target menjadi peringkat 1', () => {
  const hasil = rankingMabac([menu(1, 300), menu(2), menu(3, 700)], kriteria, target);
  assert.equal(hasil[0].menu.id, 2);
  assert.equal(hasil[0].peringkat, 1);
  assert.equal(hasil.length, 3);
});

test('urutan konsisten: skor menurun sesuai peringkat', () => {
  const hasil = rankingMabac(
    [menu(1, 450, 60), menu(2, 500, 70), menu(3, 350, 40), menu(4, 520, 75)],
    kriteria, target
  );
  for (let i = 1; i < hasil.length; i++) {
    assert.ok(hasil[i - 1].skor >= hasil[i].skor);
    assert.equal(hasil[i].peringkat, i + 1);
  }
});

test('menu yang unggul di semua kriteria mengalahkan yang unggul di sebagian', () => {
  const unggul = menu(1, 500, 70, 25, 14, 6);
  const sebagian = menu(2, 500, 70, 10, 30, 1);
  const hasil = rankingMabac([sebagian, unggul], kriteria, target);
  assert.equal(hasil[0].menu.id, 1);
});

test('bobot lebih besar membuat kriteria itu lebih menentukan', () => {
  const a = menu(1, 500, 70, 25, 14, 1); // serat jauh, lainnya pas
  const b = menu(2, 300, 70, 25, 14, 6); // kalori jauh, serat pas
  const beratKalori = [
    { kunci: 'kalori', bobot: 0.6 }, { kunci: 'karbohidrat', bobot: 0.1 },
    { kunci: 'protein', bobot: 0.1 }, { kunci: 'lemak', bobot: 0.1 }, { kunci: 'serat', bobot: 0.1 },
  ];
  const beratSerat = [
    { kunci: 'kalori', bobot: 0.1 }, { kunci: 'karbohidrat', bobot: 0.1 },
    { kunci: 'protein', bobot: 0.1 }, { kunci: 'lemak', bobot: 0.1 }, { kunci: 'serat', bobot: 0.6 },
  ];
  assert.equal(rankingMabac([a, b], beratKalori, target)[0].menu.id, 1);
  assert.equal(rankingMabac([a, b], beratSerat, target)[0].menu.id, 2);
});

test('seri diselesaikan dengan id lebih kecil dulu', () => {
  const hasil = rankingMabac([menu(5), menu(2), menu(9)], kriteria, target);
  assert.deepEqual(hasil.map((h) => h.menu.id), [2, 5, 9]);
});

test('satu menu saja dan daftar kosong tidak menimbulkan galat', () => {
  const satu = rankingMabac([menu(1, 300)], kriteria, target);
  assert.equal(satu.length, 1);
  assert.equal(satu[0].peringkat, 1);
  assert.deepEqual(rankingMabac([], kriteria, target), []);
});

test('nilai teks dari database dibaca sebagai angka', () => {
  const teks = { id: 1, nama: 'x', kalori: '500.00', karbohidrat: '70', protein: '25', lemak: '14', serat: '6' };
  const hasil = rankingMabac([teks, menu(2, 300)], kriteria, target);
  assert.equal(hasil[0].menu.id, 1);
});

test('bobot yang jumlahnya bukan 1 ditolak', () => {
  const salah = kriteria.map((k) => ({ ...k, bobot: 0.3 }));
  assert.throws(() => rankingMabac([menu(1)], salah, target), /Jumlah bobot harus 1/);
});

test('target nol, kriteria kosong, atau data tidak valid ditolak', () => {
  assert.throws(() => rankingMabac([menu(1)], kriteria, { ...target, serat: 0 }), /lebih besar dari nol/);
  assert.throws(() => rankingMabac([menu(1)], [], target), /tidak boleh kosong/);
  assert.throws(() => rankingMabac([menu(1, 'x')], kriteria, target), /tidak valid/);
});
// Contoh hitung manual dari Draft TA I (docs/proyek/04-rumus-dan-metode.md, bagian 6).
// Skor manual dibulatkan, jadi selisih dengan kode diizinkan sampai 0,002 (KNF-05).
test('hasil sama dengan perhitungan manual Draft TA I', () => {
  const kriteriaManual = [
    { kunci: 'kalori', bobot: 0.2 },
    { kunci: 'karbohidrat', bobot: 0.133 },
    { kunci: 'protein', bobot: 0.067 },
    { kunci: 'lemak', bobot: 0.4 },
    { kunci: 'serat', bobot: 0.2 },
  ];
  const targetSarapan = { kalori: 350, karbohidrat: 45, protein: 15, lemak: 8, serat: 6 };
  const menuManual = [
    menu(1, 350, 45, 20, 8, 6),
    menu(2, 300, 50, 15, 5, 3),
    menu(3, 380, 35, 18, 12, 7),
    menu(4, 320, 42, 12, 9, 8),
    menu(5, 400, 55, 22, 6, 4),
  ];
  const skorManual = { 1: 0.5405, 4: 0.1655, 5: -0.1455, 3: -0.1615, 2: -0.1795 };

  const hasil = rankingMabac(menuManual, kriteriaManual, targetSarapan);

  assert.deepEqual(hasil.map((h) => h.menu.id), [1, 4, 5, 3, 2]);
  for (const h of hasil) {
    const selisih = Math.abs(h.skor - skorManual[h.menu.id]);
    assert.ok(selisih <= 0.002, `Menu ${h.menu.id}: skor ${h.skor} berbeda ${selisih} dari manual`);
  }
});
