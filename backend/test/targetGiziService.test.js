const test = require('node:test');
const assert = require('node:assert/strict');
const {
  petakanParameter, hitungBmr, hitungKaloriTotal, hitungTargetGizi,
} = require('../src/services/targetGiziService');

// Salinan isi parameter_sistem (nilai DECIMAL dari mysql2 berupa teks).
const baris = [
  ['hb_pria_konstanta', '88.362000'], ['hb_pria_bb', '13.397000'],
  ['hb_pria_tb', '4.799000'], ['hb_pria_umur', '5.677000'],
  ['hb_wanita_konstanta', '447.593000'], ['hb_wanita_bb', '9.247000'],
  ['hb_wanita_tb', '3.098000'], ['hb_wanita_umur', '4.330000'],
].map(([kunci, nilai]) => ({ kunci, nilai }));
const p = petakanParameter(baris);

const dekat = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('BMR pria 50 th, 70 kg, 170 cm', () => {
  // 88,362 + 13,397x70 + 4,799x170 - 5,677x50 = 1558,132
  dekat(hitungBmr({ jenisKelamin: 'L', bb: '70', tb: '170', umur: 50 }, p), 1558.132);
});

test('BMR wanita 45 th, 60 kg, 155 cm', () => {
  // 447,593 + 9,247x60 + 3,098x155 - 4,330x45 = 1287,753
  dekat(hitungBmr({ jenisKelamin: 'P', bb: 60, tb: 155, umur: 45 }, p), 1287.753);
});

test('kalori total = BMR x pengali aktivitas', () => {
  dekat(hitungKaloriTotal(1558.132, '1.375'), 2142.4315, 0.001);
});

test('BMR menolak masukan tidak valid', () => {
  assert.throws(() => hitungBmr({ jenisKelamin: 'X', bb: 70, tb: 170, umur: 50 }, p), /Jenis kelamin/);
  assert.throws(() => hitungBmr({ jenisKelamin: 'L', bb: 0, tb: 170, umur: 50 }, p), /lebih besar dari nol/);
  assert.throws(() => hitungBmr({ jenisKelamin: 'L', bb: 'abc', tb: 170, umur: 50 }, p), /tidak valid/);
});

const waktuMakan = [
  { id: 1, persenEnergi: '25.00' }, { id: 2, persenEnergi: '10.00' },
  { id: 3, persenEnergi: '30.00' }, { id: 4, persenEnergi: '10.00' },
  { id: 5, persenEnergi: '25.00' },
];
const komposisi = { persenKarbohidrat: 55, persenProtein: 20, persenLemak: 25, seratGram: 25 };

test('target gizi harian: 2000 kkal, 55/20/25, serat 25 g', () => {
  const h = hitungTargetGizi({ kaloriTotal: 2000, komposisi, waktuMakan }).harian;
  dekat(h.kalori, 2000);
  dekat(h.karbohidrat, 275);   // 2000 x 55% / 4
  dekat(h.protein, 100);       // 2000 x 20% / 4
  dekat(h.lemak, 55.5556, 0.001); // 2000 x 25% / 9
  dekat(h.serat, 25);
});

test('target per waktu makan mengikuti persen energi dan jumlahnya sama dengan harian', () => {
  const t = hitungTargetGizi({ kaloriTotal: 2000, komposisi, waktuMakan });
  assert.equal(t.perWaktuMakan.length, 5);
  dekat(t.perWaktuMakan[0].kalori, 500);   // sarapan 25%
  dekat(t.perWaktuMakan[1].kalori, 200);   // selingan pagi 10%
  dekat(t.perWaktuMakan[2].kalori, 600);   // makan siang 30%
  for (const k of ['kalori', 'karbohidrat', 'protein', 'lemak', 'serat']) {
    const jumlah = t.perWaktuMakan.reduce((s, w) => s + w[k], 0);
    dekat(jumlah, t.harian[k], 0.0001);
  }
});

test('menolak persen makro dan persen energi yang tidak berjumlah 100', () => {
  assert.throws(() => hitungTargetGizi({
    kaloriTotal: 2000, waktuMakan,
    komposisi: { ...komposisi, persenLemak: 30 },
  }), /harus 100/);
  assert.throws(() => hitungTargetGizi({
    kaloriTotal: 2000, komposisi,
    waktuMakan: [{ id: 1, persenEnergi: 50 }],
  }), /harus 100/);
});
