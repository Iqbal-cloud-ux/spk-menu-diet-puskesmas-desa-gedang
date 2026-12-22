const test = require('node:test');
const assert = require('node:assert/strict');
const { siapkanBobot } = require('../src/services/bwmService');
const { rankingMabac } = require('../src/services/mabacService');

// Baris seperti keluaran ambilBobotKombinasi (bobot contoh Draft TA I).
const barisDraft = [
  { idKriteria: 1, namaKriteria: 'Kalori', satuan: 'kkal', bobot: 0.2 },
  { idKriteria: 2, namaKriteria: 'Karbohidrat', satuan: 'g', bobot: 0.133 },
  { idKriteria: 3, namaKriteria: 'Protein', satuan: 'g', bobot: 0.067 },
  { idKriteria: 4, namaKriteria: 'Lemak', satuan: 'g', bobot: 0.4 },
  { idKriteria: 5, namaKriteria: 'Serat', satuan: 'g', bobot: 0.2 },
];

test('baris bobot diubah ke bentuk rankingMabac dengan urutan tetap', () => {
  // urutan masukan diacak: hasil tetap kalori, karbohidrat, protein, lemak, serat
  const acak = [barisDraft[3], barisDraft[0], barisDraft[4], barisDraft[2], barisDraft[1]];
  assert.deepEqual(siapkanBobot(acak), [
    { kunci: 'kalori', bobot: 0.2 },
    { kunci: 'karbohidrat', bobot: 0.133 },
    { kunci: 'protein', bobot: 0.067 },
    { kunci: 'lemak', bobot: 0.4 },
    { kunci: 'serat', bobot: 0.2 },
  ]);
});

test('hasil langsung dapat dipakai rankingMabac (contoh Draft TA I)', () => {
  const target = { kalori: 350, karbohidrat: 45, protein: 15, lemak: 8, serat: 6 };
  const menu = [
    { id: 1, nama: 'M1', kalori: 350, karbohidrat: 45, protein: 20, lemak: 8, serat: 6 },
    { id: 2, nama: 'M2', kalori: 300, karbohidrat: 50, protein: 15, lemak: 5, serat: 3 },
  ];
  const hasil = rankingMabac(menu, siapkanBobot(barisDraft), target);
  assert.deepEqual(hasil.map((h) => h.menu.id), [1, 2]);
});

test('bobot kosong ditolak dengan pesan belum diisi', () => {
  assert.throws(() => siapkanBobot([]), /belum diisi/);
  assert.throws(() => siapkanBobot(undefined), /belum diisi/);
});

test('kriteria hilang, ganda, atau tidak dikenal ditolak', () => {
  assert.throws(() => siapkanBobot(barisDraft.slice(0, 4)), /belum lengkap, tidak ada: serat/);
  assert.throws(() => siapkanBobot([...barisDraft, barisDraft[0]]), /lebih dari sekali/);
  const asing = barisDraft.map((b, i) => (i === 4 ? { ...b, namaKriteria: 'Natrium' } : b));
  assert.throws(() => siapkanBobot(asing), /tidak dikenal: Natrium/);
});

test('bobot negatif atau bukan angka ditolak', () => {
  const negatif = barisDraft.map((b, i) => (i === 0 ? { ...b, bobot: -0.2 } : b));
  assert.throws(() => siapkanBobot(negatif), /tidak valid/);
  const teks = barisDraft.map((b, i) => (i === 0 ? { ...b, bobot: 'x' } : b));
  assert.throws(() => siapkanBobot(teks), /tidak valid/);
});

test('jumlah bobot bukan 1 ditolak', () => {
  const rata = barisDraft.map((b) => ({ ...b, bobot: 0.3 }));
  assert.throws(() => siapkanBobot(rata), /Jumlah bobot harus 1/);
});
