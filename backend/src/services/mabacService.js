// MABACService: meranking menu untuk SATU waktu makan dengan metode MABAC.
// Peringkat hanya preferensi; kecukupan gizi diperiksa terpisah (ValidasiGiziService).
//
// Semua kriteria diperlakukan sebagai "makin dekat ke target makin baik":
//   skor kedekatan = max(0, 1 - |nilai menu - target| / target)
// sehingga semua kriteria menjadi tipe benefit (nilai besar = baik).
// Semua fungsi murni (tidak menyentuh database).

const TOLERANSI_BOBOT = 1e-6;

function angka(nilai, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n)) throw new Error(`Nilai ${nama} tidak valid: ${nilai}`);
  return n;
}

// Langkah 0: ubah nilai gizi menu menjadi skor kedekatan terhadap target.
function hitungSkorKedekatan(menu, kriteria, target) {
  return kriteria.map((k) => {
    const t = angka(target[k.kunci], `target ${k.kunci}`);
    if (t <= 0) throw new Error(`Target ${k.kunci} harus lebih besar dari nol`);
    const n = angka(menu[k.kunci], `${k.kunci} menu ${menu.nama || menu.id}`);
    return Math.max(0, 1 - Math.abs(n - t) / t);
  });
}

// kriteria: [{ kunci: 'kalori', bobot: 0.2 }, ...]  (jumlah bobot harus 1)
// target  : { kalori: 500, ... }
// menuList: [{ id, nama, kalori, karbohidrat, ... }]
// Hasil   : [{ menu, skor, peringkat }] urut dari terbaik
function rankingMabac(menuList, kriteria, target) {
  if (!Array.isArray(kriteria) || kriteria.length === 0) {
    throw new Error('Kriteria tidak boleh kosong');
  }
  const jumlahBobot = kriteria.reduce((s, k) => s + angka(k.bobot, `bobot ${k.kunci}`), 0);
  if (Math.abs(jumlahBobot - 1) > TOLERANSI_BOBOT) {
    throw new Error(`Jumlah bobot harus 1, sekarang ${jumlahBobot}`);
  }
  if (menuList.length === 0) return [];

  const m = menuList.length;
  const n = kriteria.length;

  // 1. Matriks keputusan (skor kedekatan)
  const x = menuList.map((menu) => hitungSkorKedekatan(menu, kriteria, target));

  // 2. Normalisasi benefit: (x - min) / (max - min). Jika semua sama, 0.
  const normal = x.map(() => new Array(n).fill(0));
  for (let j = 0; j < n; j++) {
    const kolom = x.map((baris) => baris[j]);
    const min = Math.min(...kolom);
    const max = Math.max(...kolom);
    for (let i = 0; i < m; i++) {
      normal[i][j] = max === min ? 0 : (x[i][j] - min) / (max - min);
    }
  }

  // 3. Matriks tertimbang: v = w * (n + 1)
  const v = normal.map((baris) => baris.map((nilai, j) => kriteria[j].bobot * (nilai + 1)));

  // 4. Area perkiraan batas: rata-rata geometrik tiap kriteria
  const g = kriteria.map((_, j) => {
    let hasilKali = 1;
    for (let i = 0; i < m; i++) hasilKali *= v[i][j];
    return Math.pow(hasilKali, 1 / m);
  });

  // 5. Jarak ke area batas, 6. skor = jumlah jarak
  const hasil = menuList.map((menu, i) => ({
    menu,
    skor: v[i].reduce((s, nilai, j) => s + (nilai - g[j]), 0),
  }));

  // Urut menurun; jika seri, id lebih kecil dulu agar hasil selalu sama
  hasil.sort((a, b) => b.skor - a.skor || a.menu.id - b.menu.id);
  return hasil.map((h, i) => ({ ...h, peringkat: i + 1 }));
}

module.exports = { rankingMabac, hitungSkorKedekatan };