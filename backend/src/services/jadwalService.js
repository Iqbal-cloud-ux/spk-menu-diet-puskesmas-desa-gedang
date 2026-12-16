// JadwalService: menyusun jadwal menu 7 hari dari peringkat MABAC tiap waktu makan.
//
// Aturan rotasi:
//   - Tiap waktu makan memakai daftar peringkatnya sendiri (maksimal 7 menu teratas).
//   - Hari ke-d memakai menu urutan ((offset + d) mod n) dari daftar itu.
//   - Offset awal tiap waktu makan dipilih OTOMATIS agar:
//       1. sesedikit mungkin menu yang sama muncul dua kali pada hari yang sama,
//       2. selisih total peringkat antarhari sekecil mungkin (jadwal adil),
//       3. jika masih seri, dipilih offset yang paling kecil (hasil selalu sama).
//   - Jika menu yang lolos kurang dari ambang minimal, menu berulang dan diberi peringatan.
// Semua fungsi murni (tidak menyentuh database).

const JUMLAH_HARI = 7;

function nilaiJadwal(daftar, offset, jumlahHari) {
  const total = new Array(jumlahHari).fill(0);
  let bentrok = 0;
  for (let d = 0; d < jumlahHari; d++) {
    const dipakai = new Set();
    daftar.forEach((daftarMenu, w) => {
      const posisi = (offset[w] + d) % daftarMenu.length;
      total[d] += posisi + 1;
      const id = daftarMenu[posisi].menu.id;
      if (dipakai.has(id)) bentrok += 1;
      dipakai.add(id);
    });
  }
  return { bentrok, selisih: Math.max(...total) - Math.min(...total), total };
}

// rankingPerWaktu: [{ waktuMakanId, nama, ranking: [{ menu, peringkat }] }]
//   (ranking = keluaran rankingMabac, sudah terurut dari terbaik)
function susunJadwal(rankingPerWaktu, { ambangMinimalMenu = 7, jumlahHari = JUMLAH_HARI } = {}) {
  if (!Array.isArray(rankingPerWaktu) || rankingPerWaktu.length === 0) {
    throw new Error('Daftar waktu makan tidak boleh kosong');
  }
  const peringatan = [];

  const daftar = rankingPerWaktu.map((w) => {
    if (!w.ranking || w.ranking.length === 0) {
      throw new Error(`Tidak ada menu yang lolos untuk waktu makan ${w.nama || w.waktuMakanId}`);
    }
    if (w.ranking.length < ambangMinimalMenu) {
      peringatan.push(
        `Waktu makan ${w.nama || w.waktuMakanId} hanya punya ${w.ranking.length} menu yang lolos ` +
        `(kurang dari ${ambangMinimalMenu}), sehingga menu akan berulang`
      );
    }
    return w.ranking.slice(0, jumlahHari); // hanya menu teratas yang dirotasi
  });

  // Cari offset terbaik: bentrok paling sedikit, lalu selisih terkecil, lalu offset terkecil
  let terbaik = null;
  const offset = new Array(daftar.length).fill(0);
  function telusuri(w) {
    if (w === daftar.length) {
      const nilai = nilaiJadwal(daftar, offset, jumlahHari);
      if (
        !terbaik ||
        nilai.bentrok < terbaik.nilai.bentrok ||
        (nilai.bentrok === terbaik.nilai.bentrok && nilai.selisih < terbaik.nilai.selisih)
      ) {
        terbaik = { offset: offset.slice(), nilai };
      }
      return;
    }
    const batas = w === 0 ? 1 : daftar[w].length;
    for (let o = 0; o < batas; o++) {
      offset[w] = o;
      telusuri(w + 1);
    }
  }
  telusuri(0);

  const hari = [];
  for (let d = 0; d < jumlahHari; d++) {
    const slot = daftar.map((daftarMenu, w) => {
      const posisi = (terbaik.offset[w] + d) % daftarMenu.length;
      return {
        waktuMakanId: rankingPerWaktu[w].waktuMakanId,
        menu: daftarMenu[posisi].menu,
        peringkat: posisi + 1,
      };
    });
    hari.push({ hari: d + 1, slot, totalPeringkat: terbaik.nilai.total[d] });
  }

  if (terbaik.nilai.bentrok > 0) {
    hari.forEach((h) => {
      const hitung = new Map();
      h.slot.forEach((s) => hitung.set(s.menu.id, (hitung.get(s.menu.id) || 0) + 1));
      hitung.forEach((jumlah, id) => {
        if (jumlah > 1) {
          const nama = h.slot.find((s) => s.menu.id === id).menu.nama || id;
          peringatan.push(`Menu ${nama} muncul ${jumlah} kali pada hari ke-${h.hari}`);
        }
      });
    });
  }

  return {
    hari,
    offset: Object.fromEntries(rankingPerWaktu.map((w, i) => [w.waktuMakanId, terbaik.offset[i]])),
    selisihTotalPeringkat: terbaik.nilai.selisih,
    peringatan,
  };
}

module.exports = { susunJadwal };