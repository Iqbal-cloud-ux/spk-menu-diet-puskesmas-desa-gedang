// RekomendasiService: merangkai service lain menjadi alur Buat Rekomendasi Menu
// (docs/proyek/03-alur-sistem.md, langkah 2 sampai 7). Penyimpanan (langkah 8)
// dikerjakan di luar service ini.
// Semua fungsi murni (tidak menyentuh database): semua data diterima sebagai
// argumen dari pemanggil, yang membacanya lewat repository.
//
// Pemakaian oleh pemanggil:
//   1. kondisi = tentukanKondisi(masukan, { ambang, detailKombinasi })
//   2. bila kondisi.status === 'di_luar_cakupan': berhenti dengan pesan.
//   3. ambil target gizi dan bobot untuk kondisi.idKombinasi (repository).
//   4. hasil = susunRekomendasi(masukan, kondisi, data)

const { tentukanPenyakit, cariKombinasi, hitungBatasWaktuMakan, saringMenu } = require('./ruleBasedService');
const { petakanParameter, hitungBmr, hitungKaloriTotal, hitungTargetGizi } = require('./targetGiziService');
const { validasiMenu, validasiHarian } = require('./validasiGiziService');
const { siapkanBobot } = require('./bwmService');
const { rankingMabac } = require('./mabacService');
const { susunJadwal } = require('./jadwalService');

const UMUR_DEWASA = 18; // KNF-07: di bawah umur ini tampil peringatan

// Kunci parameter_sistem yang wajib ada. Tanpa pemeriksaan ini, kunci yang
// hilang membuat perhitungan diam-diam menghasilkan NaN.
const PARAMETER_WAJIB = [
  'hb_pria_konstanta', 'hb_pria_bb', 'hb_pria_tb', 'hb_pria_umur',
  'hb_wanita_konstanta', 'hb_wanita_bb', 'hb_wanita_tb', 'hb_wanita_umur',
  'toleransi_harian_persen', 'toleransi_waktu_makan_persen', 'ambang_minimal_menu',
];

// masukan : { jenisKelamin: 'L' | 'P', biokimia: { td_sistolik, td_diastolik,
//             kolesterol, gula_darah, asam_urat } }  (biokimia boleh kosong sebagian)
// data    : { ambang, detailKombinasi }  (keluaran aturanRepository)
// Hasil   : { status: 'di_luar_cakupan' } bila tidak ada kondisi terdeteksi
//           (keputusan 21), atau { status: 'terdeteksi', penyakitIds, alasan, idKombinasi }.
function tentukanKondisi(masukan, { ambang, detailKombinasi }) {
  const { penyakitIds, alasan } = tentukanPenyakit(
    { jenisKelamin: masukan.jenisKelamin }, masukan.biokimia || {}, ambang
  );
  if (penyakitIds.length === 0) return { status: 'di_luar_cakupan' };

  const idKombinasi = cariKombinasi(penyakitIds, detailKombinasi);
  if (idKombinasi === null) {
    throw new Error(`Kombinasi penyakit ${penyakitIds.join(', ')} tidak ditemukan di data referensi`);
  }
  return { status: 'terdeteksi', penyakitIds, alasan, idKombinasi };
}

// Menggolongkan menu yang tidak memadai: kurang, lebih, atau campuran
// (sebagian zat kurang dan sebagian lebih). Dipakai untuk ringkasan, dan kelak
// untuk pengurangan porsi (hanya menu yang kelebihan, keputusan 20).
function golonganTidakMemadai(rincian) {
  const arah = new Set(rincian.filter((r) => !r.memenuhi).map((r) => r.arah));
  if (arah.has('kurang') && arah.has('lebih')) return 'campuran';
  return arah.has('kurang') ? 'kurang' : 'lebih';
}

// Saring, validasi (penyaring Opsi A), dan ringkasan untuk SATU waktu makan.
function prosesWaktuMakan(w, target, { menu, pantangan, alergenIds, toleransi }) {
  const kandidat = menu.filter((m) => (m.waktuMakanIds || []).includes(w.id));
  const batas = hitungBatasWaktuMakan(pantangan, w.persenEnergi, target.kalori);
  const { lolos, tereliminasi } = saringMenu(kandidat, batas, alergenIds);

  const memadai = [];
  const tidakMemadai = { kurang: 0, lebih: 0, campuran: 0 };
  for (const m of lolos) {
    const hasil = validasiMenu(m, target, toleransi);
    if (hasil.memadai) memadai.push(m);
    else tidakMemadai[golonganTidakMemadai(hasil.rincian)] += 1;
  }

  const karenaAlergi = (t) => t.alasan.some((a) => a.startsWith('mengandung alergen'));
  const karenaPantangan = (t) => t.alasan.some((a) => !a.startsWith('mengandung alergen') && a !== 'menu tidak aktif');
  return {
    memadai,
    ringkasan: {
      idWaktuMakan: w.id,
      nama: w.nama,
      jumlahKandidat: kandidat.length,
      dibuangPantangan: tereliminasi.filter(karenaPantangan).length,
      dibuangAlergi: tereliminasi.filter(karenaAlergi).length,
      tidakMemadai,
      jumlahMemadai: memadai.length,
    },
  };
}

// masukan : { jenisKelamin, umur, bb, tb, idTingkatAktivitas, alergenIds }
// kondisi : hasil tentukanKondisi dengan status 'terdeteksi'
// data    : {
//   parameterSistem   : keluaran ambilSemuaParameter
//   waktuMakan        : keluaran ambilWaktuMakan
//   tingkatAktivitas  : keluaran ambilTingkatAktivitas
//   batasPantangan    : keluaran ambilBatasPantangan (boleh berisi penyakit lain;
//                       disaring menurut kondisi.penyakitIds)
//   targetGiziKombinasi: keluaran ambilTargetGiziKombinasi(kondisi.idKombinasi)
//   barisBobot        : keluaran ambilBobotKombinasi(kondisi.idKombinasi)
//   menu              : keluaran ambilMenuAktif
// }
// Hasil:
//   { status: 'perlu_manual', idWaktuMakan, namaWaktuMakan, ringkasanPenyaringan }
//     bila ada waktu makan tanpa menu memadai. Pengurangan porsi belum dibuat
//     (diblokir pertanyaan terbuka), jadi untuk sementara langsung berhenti
//     seperti cabang "porsi tidak bisa dikurangi lagi" (keputusan 20f).
//   { status: 'berhasil', ... } berisi kebutuhan, target, jadwal 7 hari,
//     validasi harian, peringatan, dan ringkasan penyaringan.
function susunRekomendasi(masukan, kondisi, data) {
  if (!kondisi || kondisi.status !== 'terdeteksi') {
    throw new Error('susunRekomendasi hanya untuk pasien dengan kondisi terdeteksi');
  }

  // Parameter sistem
  const p = petakanParameter(data.parameterSistem || []);
  const hilang = PARAMETER_WAJIB.filter((k) => p[k] === undefined);
  if (hilang.length > 0) throw new Error(`Parameter sistem belum lengkap, tidak ada: ${hilang.join(', ')}`);

  // Kebutuhan kalori dan target gizi
  const aktivitas = (data.tingkatAktivitas || []).find((t) => t.id === masukan.idTingkatAktivitas);
  if (!aktivitas) throw new Error(`Tingkat aktivitas tidak dikenal: ${masukan.idTingkatAktivitas}`);
  if (!data.targetGiziKombinasi) {
    throw new Error(`Target gizi untuk kombinasi ${kondisi.idKombinasi} belum diisi`);
  }
  const bmr = hitungBmr(masukan, p);
  const kaloriTotal = hitungKaloriTotal(bmr, aktivitas.pengali);
  const waktuMakan = [...(data.waktuMakan || [])].sort((a, b) => a.urutan - b.urutan);
  const target = hitungTargetGizi({ kaloriTotal, komposisi: data.targetGiziKombinasi, waktuMakan });

  // Bobot BWM (diambil, tidak dihitung ulang)
  const kriteria = siapkanBobot(data.barisBobot);

  // Per waktu makan: saring, validasi, rangking
  const pantangan = (data.batasPantangan || []).filter((b) => kondisi.penyakitIds.includes(b.idPenyakit));
  const alergenIds = masukan.alergenIds || [];
  const ringkasanPenyaringan = [];
  const rankingPerWaktu = [];
  for (const w of waktuMakan) {
    const targetWaktu = target.perWaktuMakan.find((t) => t.idWaktuMakan === w.id);
    const { memadai, ringkasan } = prosesWaktuMakan(w, targetWaktu, {
      menu: data.menu || [], pantangan, alergenIds, toleransi: p.toleransi_waktu_makan_persen,
    });
    ringkasanPenyaringan.push(ringkasan);
    if (memadai.length === 0) {
      return { status: 'perlu_manual', idWaktuMakan: w.id, namaWaktuMakan: w.nama, ringkasanPenyaringan };
    }
    rankingPerWaktu.push({ waktuMakanId: w.id, nama: w.nama, ranking: rankingMabac(memadai, kriteria, targetWaktu) });
  }

  // Jadwal 7 hari
  const jadwal = susunJadwal(rankingPerWaktu, { ambangMinimalMenu: p.ambang_minimal_menu });

  // Validasi harian (hanya peringatan, keputusan 14)
  const hasilHarian = jadwal.hari.map((h) => {
    const v = validasiHarian(h.slot.map((s) => s.menu), target.harian, p.toleransi_harian_persen);
    return { hari: h.hari, memadai: v.memadai, peringatan: v.peringatan };
  });

  const peringatan = [];
  if (Number(masukan.umur) < UMUR_DEWASA) {
    peringatan.push(`Pasien berumur di bawah ${UMUR_DEWASA} tahun. Periksa kembali kesesuaian rekomendasi.`);
  }
  peringatan.push(...jadwal.peringatan);
  for (const h of hasilHarian) {
    for (const teks of h.peringatan) peringatan.push(`Hari ke-${h.hari}: ${teks}`);
  }

  return {
    status: 'berhasil',
    penyakitIds: kondisi.penyakitIds,
    alasan: kondisi.alasan,
    idKombinasi: kondisi.idKombinasi,
    bmr,
    kaloriTotal,
    target,
    jadwal,
    validasiHarian: hasilHarian,
    peringatan,
    ringkasanPenyaringan,
  };
}

module.exports = { tentukanKondisi, susunRekomendasi };
