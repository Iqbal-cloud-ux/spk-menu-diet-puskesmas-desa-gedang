// RuleBasedService: lapis 1 menentukan kondisi diet dari data biokimia,
// lapis 2 menyaring menu menurut pantangan dan alergi.
// Semua fungsi murni (tidak menyentuh database).

const PEMBANDING = {
  '>=': (a, b) => a >= b,
  '>': (a, b) => a > b,
  '<=': (a, b) => a <= b,
  '<': (a, b) => a < b,
};

// ---------------------------------------------------------------------
// LAPIS 1: tentukan penyakit yang terdeteksi
// ---------------------------------------------------------------------
// pasien   : { jenisKelamin: 'L' | 'P' }
// biokimia : { td_sistolik, td_diastolik, kolesterol, gula_darah, asam_urat }
//            nilai boleh kosong (null/undefined) bila tidak diperiksa
// ambang   : baris ambang_kondisi dengan kode parameter, contoh:
//            { idPenyakit: 1, kodeParameter: 'td_sistolik', operator: '>=',
//              nilai: '140.0', jenisKelamin: null }
// Beberapa aturan pada penyakit yang sama digabung dengan ATAU.
function tentukanPenyakit(pasien, biokimia, ambang) {
  const terpenuhi = new Map(); // idPenyakit -> daftar alasan

  for (const aturan of ambang) {
    const bandingkan = PEMBANDING[aturan.operator];
    if (!bandingkan) throw new Error(`Operator tidak dikenal: ${aturan.operator}`);

    // Aturan khusus jenis kelamin dilewati bila pasien berbeda.
    if (aturan.jenisKelamin && aturan.jenisKelamin !== pasien.jenisKelamin) continue;

    const mentah = biokimia[aturan.kodeParameter];
    if (mentah === null || mentah === undefined || mentah === '') continue; // tidak diperiksa
    const nilaiPasien = Number(mentah);
    if (!Number.isFinite(nilaiPasien)) {
      throw new Error(`Nilai ${aturan.kodeParameter} tidak valid: ${mentah}`);
    }

    if (bandingkan(nilaiPasien, Number(aturan.nilai))) {
      if (!terpenuhi.has(aturan.idPenyakit)) terpenuhi.set(aturan.idPenyakit, []);
      terpenuhi.get(aturan.idPenyakit).push({
        parameter: aturan.kodeParameter,
        nilaiPasien,
        operator: aturan.operator,
        ambang: Number(aturan.nilai),
      });
    }
  }

  return {
    penyakitIds: [...terpenuhi.keys()].sort((a, b) => a - b),
    alasan: Object.fromEntries(terpenuhi),
  };
}

// Mencari id kombinasi penyakit yang isinya persis sama dengan penyakit terdeteksi.
// detail: baris kombinasi_penyakit_detail, contoh { idKombinasiPenyakit: 5, idPenyakit: 1 }
// Mengembalikan null bila tidak ada penyakit terdeteksi atau tidak ada kombinasi yang cocok.
function cariKombinasi(penyakitIds, detail) {
  if (penyakitIds.length === 0) return null;

  const perKombinasi = new Map();
  for (const d of detail) {
    if (!perKombinasi.has(d.idKombinasiPenyakit)) perKombinasi.set(d.idKombinasiPenyakit, []);
    perKombinasi.get(d.idKombinasiPenyakit).push(d.idPenyakit);
  }

  const dicari = [...penyakitIds].sort((a, b) => a - b).join(',');
  for (const [idKombinasi, isi] of perKombinasi) {
    if ([...isi].sort((a, b) => a - b).join(',') === dicari) return idKombinasi;
  }
  return null;
}

// ---------------------------------------------------------------------
// LAPIS 2: saring menu menurut pantangan dan alergi (per waktu makan)
// ---------------------------------------------------------------------
// Nama kolom zat gizi di objek menu (camelCase) menurut kode di tabel zat_gizi.
const KOLOM_MENU = { natrium: 'natrium', gula: 'gula', lemak_jenuh: 'lemakJenuh', purin: 'purin' };
// Energi per gram, dipakai untuk batas berbasis persen energi.
const KKAL_PER_GRAM_ZAT = { gula: 4, lemak_jenuh: 9 };

// Mengubah batas pantangan menjadi batas untuk SATU waktu makan.
// pantangan   : [{ kodeZat, nilai, basis }]  (baris batas_pantangan penyakit terdeteksi)
// persenEnergi: persen energi waktu makan itu (misal 25 untuk sarapan)
// kaloriWaktuMakan: target kalori waktu makan itu (dari TargetGiziService)
// Bila beberapa penyakit membatasi zat yang sama, dipakai yang paling ketat.
function hitungBatasWaktuMakan(pantangan, persenEnergi, kaloriWaktuMakan) {
  const batas = {};
  for (const b of pantangan) {
    if (!KOLOM_MENU[b.kodeZat]) throw new Error(`Zat gizi tidak dikenal: ${b.kodeZat}`);
    const nilai = Number(b.nilai);
    let hasil;
    if (b.basis === 'per_hari') {
      hasil = (nilai * Number(persenEnergi)) / 100;
    } else if (b.basis === 'persen_energi') {
      const kkalPerGram = KKAL_PER_GRAM_ZAT[b.kodeZat];
      if (!kkalPerGram) throw new Error(`Batas persen energi tidak berlaku untuk ${b.kodeZat}`);
      hasil = (nilai / 100) * Number(kaloriWaktuMakan) / kkalPerGram;
    } else {
      throw new Error(`Basis batas belum didukung: ${b.basis}`);
    }
    if (batas[b.kodeZat] === undefined || hasil < batas[b.kodeZat]) batas[b.kodeZat] = hasil;
  }
  return batas;
}

// menuList   : [{ id, nama, natrium, gula, lemakJenuh, purin, alergenIds, aktif }]
// batas      : hasil hitungBatasWaktuMakan
// alergenPasien: [idAlergen] yang dimiliki pasien
// Mengembalikan { lolos, tereliminasi: [{ menu, alasan }] }.
// Menu yang nilainya tepat sama dengan batas dianggap lolos.
function saringMenu(menuList, batas, alergenPasien) {
  const lolos = [];
  const tereliminasi = [];

  for (const menu of menuList) {
    const alasan = [];

    if (menu.aktif === false) alasan.push('menu tidak aktif');

    for (const [kodeZat, batasZat] of Object.entries(batas)) {
      const nilaiMenu = Number(menu[KOLOM_MENU[kodeZat]]);
      if (nilaiMenu > batasZat) {
        alasan.push(`${kodeZat} ${nilaiMenu} melebihi batas ${Math.round(batasZat * 100) / 100}`);
      }
    }

    const bentrok = (menu.alergenIds || []).filter((a) => alergenPasien.includes(a));
    if (bentrok.length > 0) alasan.push(`mengandung alergen ${bentrok.join(', ')}`);

    if (alasan.length === 0) lolos.push(menu);
    else tereliminasi.push({ menu, alasan });
  }

  return { lolos, tereliminasi };
}

module.exports = { tentukanPenyakit, cariKombinasi, hitungBatasWaktuMakan, saringMenu };