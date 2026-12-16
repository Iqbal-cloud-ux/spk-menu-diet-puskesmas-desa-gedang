// TargetGiziService: menghitung kebutuhan kalori dan target gizi.
// Semua fungsi murni (tidak menyentuh database), sehingga mudah diuji.
// Catatan: mysql2 mengembalikan kolom DECIMAL sebagai teks, jadi semua
// angka dari database dikonversi dengan Number() sebelum dihitung.

const KALORI_PER_GRAM = { karbohidrat: 4, protein: 4, lemak: 9 }; // faktor Atwater

function angka(nilai, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n)) {
    throw new Error(`Nilai ${nama} tidak valid: ${nilai}`);
  }
  return n;
}

// Mengubah daftar baris parameter_sistem menjadi objek { kunci: nilai }.
function petakanParameter(baris) {
  const hasil = {};
  for (const b of baris) hasil[b.kunci] = angka(b.nilai, b.kunci);
  return hasil;
}

// Harris-Benedict revisi 1984. Koefisien dibaca dari parameter_sistem.
// pasien: { jenisKelamin: 'L' | 'P', bb (kg), tb (cm), umur (tahun) }
function hitungBmr(pasien, p) {
  const awalan = { L: 'hb_pria', P: 'hb_wanita' }[pasien.jenisKelamin];
  if (!awalan) throw new Error(`Jenis kelamin tidak valid: ${pasien.jenisKelamin}`);
  const bb = angka(pasien.bb, 'BB');
  const tb = angka(pasien.tb, 'TB');
  const umur = angka(pasien.umur, 'umur');
  if (bb <= 0 || tb <= 0 || umur <= 0) {
    throw new Error('BB, TB, dan umur harus lebih besar dari nol');
  }
  return (
    p[`${awalan}_konstanta`] +
    p[`${awalan}_bb`] * bb +
    p[`${awalan}_tb`] * tb -
    p[`${awalan}_umur`] * umur
  );
}

function hitungKaloriTotal(bmr, pengaliAktivitas) {
  return bmr * angka(pengaliAktivitas, 'pengali aktivitas');
}

// komposisi: { persenKarbohidrat, persenProtein, persenLemak, seratGram }
// waktuMakan: [{ id, persenEnergi }]
// Hasil: target harian dan target tiap waktu makan untuk lima kriteria MABAC.
function hitungTargetGizi({ kaloriTotal, komposisi, waktuMakan }) {
  const kalori = angka(kaloriTotal, 'kalori total');
  const pk = angka(komposisi.persenKarbohidrat, 'persen karbohidrat');
  const pp = angka(komposisi.persenProtein, 'persen protein');
  const pl = angka(komposisi.persenLemak, 'persen lemak');
  const serat = angka(komposisi.seratGram, 'serat');

  if (Math.abs(pk + pp + pl - 100) > 0.01) {
    throw new Error('Jumlah persen karbohidrat, protein, dan lemak harus 100');
  }
  const jumlahEnergi = waktuMakan.reduce((s, w) => s + angka(w.persenEnergi, 'persen energi'), 0);
  if (Math.abs(jumlahEnergi - 100) > 0.01) {
    throw new Error('Jumlah persen energi seluruh waktu makan harus 100');
  }

  const hitung = (kkal, bagianSerat) => ({
    kalori: kkal,
    karbohidrat: (kkal * pk) / 100 / KALORI_PER_GRAM.karbohidrat,
    protein: (kkal * pp) / 100 / KALORI_PER_GRAM.protein,
    lemak: (kkal * pl) / 100 / KALORI_PER_GRAM.lemak,
    serat: bagianSerat,
  });

  return {
    harian: hitung(kalori, serat),
    // Serat dibagi mengikuti persen energi tiap waktu makan.
    perWaktuMakan: waktuMakan.map((w) => {
      const bagian = angka(w.persenEnergi, 'persen energi') / 100;
      return { idWaktuMakan: w.id, ...hitung(kalori * bagian, serat * bagian) };
    }),
  };
}

module.exports = { petakanParameter, hitungBmr, hitungKaloriTotal, hitungTargetGizi };
