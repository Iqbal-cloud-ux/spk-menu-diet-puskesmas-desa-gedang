const test = require('node:test');
const assert = require('node:assert/strict');
const { tentukanKondisi, susunRekomendasi } = require('../src/services/rekomendasiService');
const tg = require('../src/services/targetGiziService');

// ---------------------------------------------------------------------
// Data fiktif kecil (bukan data asli)
// ---------------------------------------------------------------------
const ambang = [
  { id: 1, idPenyakit: 1, kodeParameter: 'td_sistolik', operator: '>=', nilai: 140, jenisKelamin: null },
  { id: 5, idPenyakit: 4, kodeParameter: 'asam_urat', operator: '>', nilai: 7, jenisKelamin: 'L' },
  { id: 6, idPenyakit: 4, kodeParameter: 'asam_urat', operator: '>', nilai: 6, jenisKelamin: 'P' },
];
const detailKombinasi = [
  { idKombinasiPenyakit: 1, idPenyakit: 1 },
  { idKombinasiPenyakit: 4, idPenyakit: 4 },
  { idKombinasiPenyakit: 7, idPenyakit: 1 },
  { idKombinasiPenyakit: 7, idPenyakit: 4 },
];
const parameterSistem = [
  ['hb_pria_konstanta', 88.362], ['hb_pria_bb', 13.397], ['hb_pria_tb', 4.799], ['hb_pria_umur', 5.677],
  ['hb_wanita_konstanta', 447.593], ['hb_wanita_bb', 9.247], ['hb_wanita_tb', 3.098], ['hb_wanita_umur', 4.33],
  ['toleransi_harian_persen', 10], ['toleransi_waktu_makan_persen', 15], ['ambang_minimal_menu', 7],
].map(([kunci, nilai], i) => ({ id: i + 1, kunci, nilai, keterangan: null }));
const waktuMakan = [
  { id: 1, nama: 'Sarapan', urutan: 1, persenEnergi: 25 },
  { id: 2, nama: 'Selingan Pagi', urutan: 2, persenEnergi: 10 },
  { id: 3, nama: 'Makan Siang', urutan: 3, persenEnergi: 30 },
  { id: 4, nama: 'Selingan Sore', urutan: 4, persenEnergi: 10 },
  { id: 5, nama: 'Makan Malam', urutan: 5, persenEnergi: 25 },
];
const tingkatAktivitas = [{ id: 2, nama: 'Sedang', pengali: 1.55, batasPenguranganPorsiPersen: null }];
const batasPantangan = [
  { id: 1, idPenyakit: 1, kodeZat: 'natrium', nilai: 2000, basis: 'per_hari' },
  { id: 4, idPenyakit: 4, kodeZat: 'purin', nilai: 150, basis: 'per_hari' },
];
const targetGiziKombinasi = { idKombinasiPenyakit: 1, persenKarbohidrat: 55, persenProtein: 20, persenLemak: 25, seratGram: 25 };
const barisBobot = ['Kalori', 'Karbohidrat', 'Protein', 'Lemak', 'Serat']
  .map((namaKriteria, i) => ({ idKriteria: i + 1, namaKriteria, satuan: 'g', bobot: 0.2 }));

// Pasien fiktif: wanita 45 tahun, BB 60, TB 155, aktivitas sedang, TD 150 (hipertensi).
const masukan = {
  jenisKelamin: 'P', umur: 45, bb: 60, tb: 155, idTingkatAktivitas: 2, alergenIds: [],
  biokimia: { td_sistolik: 150, td_diastolik: 85, kolesterol: null, gula_darah: null, asam_urat: 5.0 },
};

// Target per waktu makan pasien di atas, untuk membuat menu yang pas.
const targetPasien = tg.hitungTargetGizi({
  kaloriTotal: tg.hitungKaloriTotal(tg.hitungBmr(masukan, tg.petakanParameter(parameterSistem)), 1.55),
  komposisi: targetGiziKombinasi, waktuMakan,
});

// Tujuh menu per waktu makan, energi dan makro = target x faktor.
const FAKTOR_PAS = [0.92, 0.95, 0.98, 1.0, 1.02, 1.05, 1.08];
function buatMenu(faktorPerWaktu = {}) {
  const hasil = [];
  for (const w of waktuMakan) {
    const t = targetPasien.perWaktuMakan.find((x) => x.idWaktuMakan === w.id);
    (faktorPerWaktu[w.id] || FAKTOR_PAS).forEach((f, i) => {
      hasil.push({
        id: w.id * 100 + i, nama: `Menu ${w.id}-${i}`, aktif: true,
        kalori: t.kalori * f, karbohidrat: t.karbohidrat * f, protein: t.protein * f,
        lemak: t.lemak * f, serat: t.serat * f,
        natrium: 100, gula: 1, lemakJenuh: 0.5, purin: 5,
        waktuMakanIds: [w.id], alergenIds: [],
      });
    });
  }
  return hasil;
}

const dataDasar = (ubah = {}) => ({
  parameterSistem, waktuMakan, tingkatAktivitas, batasPantangan,
  targetGiziKombinasi, barisBobot, menu: buatMenu(), ...ubah,
});
const kondisiDari = (m) => tentukanKondisi(m, { ambang, detailKombinasi });

// ---------------------------------------------------------------------
test('tentukanKondisi: hipertensi saja menghasilkan kombinasi 1', () => {
  const k = kondisiDari(masukan);
  assert.equal(k.status, 'terdeteksi');
  assert.deepEqual(k.penyakitIds, [1]);
  assert.equal(k.idKombinasi, 1);
});

test('tentukanKondisi: tanpa kondisi terdeteksi berstatus di luar cakupan', () => {
  const normal = { ...masukan, biokimia: { td_sistolik: 120, asam_urat: 5 } };
  assert.deepEqual(kondisiDari(normal), { status: 'di_luar_cakupan' });
});

test('jalur berhasil: jadwal 7 hari x 5 waktu makan tanpa peringatan', () => {
  const hasil = susunRekomendasi(masukan, kondisiDari(masukan), dataDasar());
  assert.equal(hasil.status, 'berhasil');
  assert.equal(hasil.idKombinasi, 1);
  assert.equal(hasil.jadwal.hari.length, 7);
  assert.ok(hasil.jadwal.hari.every((h) => h.slot.length === 5));
  assert.ok(Math.abs(hasil.kaloriTotal - 1996.02) < 0.01);
  assert.deepEqual(hasil.peringatan, []);
  assert.ok(hasil.validasiHarian.every((h) => h.memadai));
  assert.ok(hasil.ringkasanPenyaringan.every((r) => r.jumlahMemadai === 7));
});

test('tidak ada menu memadai di satu waktu makan: berhenti perlu penanganan manual', () => {
  const data = dataDasar({ menu: buatMenu({ 1: [0.5, 0.5, 0.5, 0.6, 0.6, 0.6, 0.6] }) });
  const hasil = susunRekomendasi(masukan, kondisiDari(masukan), data);
  assert.equal(hasil.status, 'perlu_manual');
  assert.equal(hasil.idWaktuMakan, 1);
  assert.deepEqual(hasil.ringkasanPenyaringan[0].tidakMemadai, { kurang: 7, lebih: 0, campuran: 0 });
});

test('alergi menyingkirkan menu dan menu kurang dari 7 memunculkan peringatan', () => {
  const menu = buatMenu();
  menu.find((m) => m.id === 100).alergenIds = [5];
  const pasien = { ...masukan, alergenIds: [5] };
  const hasil = susunRekomendasi(pasien, kondisiDari(pasien), dataDasar({ menu }));
  assert.equal(hasil.status, 'berhasil');
  const sarapan = hasil.ringkasanPenyaringan[0];
  assert.equal(sarapan.dibuangAlergi, 1);
  assert.equal(sarapan.jumlahMemadai, 6);
  assert.ok(hasil.jadwal.hari.every((h) => h.slot.every((s) => s.menu.id !== 100)));
  assert.ok(hasil.peringatan.some((p) => p.includes('Sarapan hanya punya 6 menu')));
});

test('pantangan hanya dari penyakit terdeteksi: purin tinggi dibuang bila ada gout', () => {
  const menu = buatMenu();
  menu.find((m) => m.id === 300).purin = 200;
  // Hipertensi saja: batas purin tidak berlaku, menu tetap lolos
  const hanyaHt = susunRekomendasi(masukan, kondisiDari(masukan), dataDasar({ menu }));
  assert.equal(hanyaHt.ringkasanPenyaringan[2].dibuangPantangan, 0);
  // Hipertensi dan gout (asam urat 6,5 pada wanita): menu purin tinggi dibuang
  const htGout = { ...masukan, biokimia: { ...masukan.biokimia, asam_urat: 6.5 } };
  const k = kondisiDari(htGout);
  assert.equal(k.idKombinasi, 7);
  const hasil = susunRekomendasi(htGout, k, dataDasar({ menu }));
  assert.equal(hasil.ringkasanPenyaringan[2].dibuangPantangan, 1);
});

test('umur di bawah 18 tahun memunculkan peringatan', () => {
  const remaja = { ...masukan, umur: 16 };
  const hasil = susunRekomendasi(remaja, kondisiDari(remaja), dataDasar());
  assert.ok(hasil.peringatan[0].includes('di bawah 18 tahun'));
});

test('validasi harian hanya peringatan: jadwal tetap dibuat', () => {
  // Semua menu 12 persen di bawah target: lolos per waktu makan (15%),
  // tetapi total harian kurang dari toleransi harian (10%).
  const f = [0.88, 0.88, 0.88, 0.88, 0.88, 0.88, 0.88];
  const data = dataDasar({ menu: buatMenu({ 1: f, 2: f, 3: f, 4: f, 5: f }) });
  const hasil = susunRekomendasi(masukan, kondisiDari(masukan), data);
  assert.equal(hasil.status, 'berhasil');
  assert.ok(hasil.validasiHarian.every((h) => !h.memadai));
  assert.ok(hasil.peringatan.some((p) => p.startsWith('Hari ke-1: kalori kurang')));
});

test('data wajib yang hilang menghasilkan galat yang jelas', () => {
  const k = kondisiDari(masukan);
  assert.throws(() => susunRekomendasi(masukan, k, dataDasar({ targetGiziKombinasi: null })), /Target gizi untuk kombinasi 1 belum diisi/);
  assert.throws(() => susunRekomendasi(masukan, k, dataDasar({ parameterSistem: parameterSistem.slice(0, 10) })), /tidak ada: ambang_minimal_menu/);
  assert.throws(() => susunRekomendasi(masukan, k, dataDasar({ barisBobot: [] })), /belum diisi/);
  assert.throws(() => susunRekomendasi({ ...masukan, idTingkatAktivitas: 9 }, k, dataDasar()), /Tingkat aktivitas tidak dikenal/);
});
