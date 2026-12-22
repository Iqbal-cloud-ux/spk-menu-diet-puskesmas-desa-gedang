// BWMService: menyiapkan bobot kriteria untuk MABAC.
// Bobot BWM dihitung DI LUAR sistem oleh pengembang (kuesioner ahli gizi,
// Rezaei 2015) dan disimpan di bobot_kriteria. Service ini TIDAK menghitung
// ulang BWM: hanya memeriksa bobot satu kombinasi dan mengubahnya ke bentuk
// masukan rankingMabac.
// Semua fungsi murni (tidak menyentuh database).

const TOLERANSI_BOBOT = 1e-6; // sama dengan mabacService

// Urutan tetap lima kriteria. Kunci sama dengan nama properti menu dan target.
const KUNCI_KRITERIA = ['kalori', 'karbohidrat', 'protein', 'lemak', 'serat'];

// barisBobot: keluaran ambilBobotKombinasi, contoh
//   [{ idKriteria: 1, namaKriteria: 'Kalori', satuan: 'kkal', bobot: 0.2 }, ...]
// Hasil: [{ kunci: 'kalori', bobot: 0.2 }, ...] dalam urutan KUNCI_KRITERIA.
// Melempar galat bila bobot kosong, ada kriteria hilang/ganda/tidak dikenal,
// bobot negatif atau bukan angka, atau jumlah bobot bukan 1.
function siapkanBobot(barisBobot) {
  if (!Array.isArray(barisBobot) || barisBobot.length === 0) {
    throw new Error('Bobot kriteria untuk kombinasi penyakit ini belum diisi');
  }

  const bobotPerKunci = new Map();
  for (const b of barisBobot) {
    const kunci = String(b.namaKriteria ?? '').trim().toLowerCase();
    if (!KUNCI_KRITERIA.includes(kunci)) {
      throw new Error(`Kriteria tidak dikenal: ${b.namaKriteria}`);
    }
    if (bobotPerKunci.has(kunci)) {
      throw new Error(`Kriteria ${b.namaKriteria} muncul lebih dari sekali`);
    }
    const bobot = Number(b.bobot);
    if (!Number.isFinite(bobot) || bobot < 0) {
      throw new Error(`Bobot ${b.namaKriteria} tidak valid: ${b.bobot}`);
    }
    bobotPerKunci.set(kunci, bobot);
  }

  const hilang = KUNCI_KRITERIA.filter((k) => !bobotPerKunci.has(k));
  if (hilang.length > 0) {
    throw new Error(`Bobot kriteria belum lengkap, tidak ada: ${hilang.join(', ')}`);
  }

  const hasil = KUNCI_KRITERIA.map((kunci) => ({ kunci, bobot: bobotPerKunci.get(kunci) }));
  const jumlah = hasil.reduce((s, k) => s + k.bobot, 0);
  if (Math.abs(jumlah - 1) > TOLERANSI_BOBOT) {
    throw new Error(`Jumlah bobot harus 1, sekarang ${jumlah}`);
  }
  return hasil;
}

module.exports = { siapkanBobot, KUNCI_KRITERIA };
