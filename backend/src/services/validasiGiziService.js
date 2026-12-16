// ValidasiGiziService: memeriksa kecukupan gizi.
// Peringkat MABAC hanya preferensi, jadi kecukupan gizi diperiksa terpisah:
//   - per waktu makan (toleransi dari parameter_sistem: toleransi_waktu_makan_persen)
//   - per hari       (toleransi dari parameter_sistem: toleransi_harian_persen)
// Yang diperiksa hanya energi dan zat gizi makro. Hasilnya berupa peringatan,
// tidak pernah memblokir jadwal: keputusan akhir ada pada ahli gizi.
// Semua fungsi murni (tidak menyentuh database).

const ZAT_DIPERIKSA = ['kalori', 'karbohidrat', 'protein', 'lemak'];
const EPSILON = 1e-9; // menghindari galat pembulatan di batas toleransi

function angka(nilai, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n)) throw new Error(`Nilai ${nama} tidak valid: ${nilai}`);
  return n;
}

// Membandingkan satu set nilai gizi dengan target.
// nilai, target : { kalori, karbohidrat, protein, lemak }
function bandingkan(nilai, target, toleransiPersen) {
  const toleransi = angka(toleransiPersen, 'toleransi');
  const rincian = [];

  for (const zat of ZAT_DIPERIKSA) {
    const t = angka(target[zat], `target ${zat}`);
    if (t <= 0) throw new Error(`Target ${zat} harus lebih besar dari nol`);
    const n = angka(nilai[zat], zat);
    const selisihPersen = ((n - t) / t) * 100;
    const memenuhi = Math.abs(selisihPersen) <= toleransi + EPSILON;
    rincian.push({
      zat,
      target: t,
      nilai: n,
      selisihPersen,
      memenuhi,
      arah: memenuhi ? 'sesuai' : selisihPersen < 0 ? 'kurang' : 'lebih',
    });
  }

  return {
    memadai: rincian.every((r) => r.memenuhi),
    rincian,
    peringatan: rincian
      .filter((r) => !r.memenuhi)
      .map((r) => `${r.zat} ${r.arah} ${Math.round(Math.abs(r.selisihPersen) * 10) / 10} persen dari target`),
  };
}

// Gizi efektif sebuah menu setelah porsi disesuaikan (persenPorsi 100 = porsi penuh).
function giziEfektif(menu) {
  const faktor = menu.persenPorsi === undefined ? 1 : angka(menu.persenPorsi, 'persen porsi') / 100;
  const hasil = {};
  for (const zat of ZAT_DIPERIKSA) hasil[zat] = angka(menu[zat], zat) * faktor;
  return hasil;
}

// Validasi SATU menu terhadap target satu waktu makan.
function validasiMenu(menu, targetWaktuMakan, toleransiPersen) {
  return bandingkan(giziEfektif(menu), targetWaktuMakan, toleransiPersen);
}

// Validasi total gizi satu hari terhadap target harian.
// menuHari: daftar menu yang dimakan pada hari itu (satu per waktu makan)
function validasiHarian(menuHari, targetHarian, toleransiPersen) {
  const total = { kalori: 0, karbohidrat: 0, protein: 0, lemak: 0 };
  for (const menu of menuHari) {
    const g = giziEfektif(menu);
    for (const zat of ZAT_DIPERIKSA) total[zat] += g[zat];
  }
  return bandingkan(total, targetHarian, toleransiPersen);
}

module.exports = { validasiMenu, validasiHarian };