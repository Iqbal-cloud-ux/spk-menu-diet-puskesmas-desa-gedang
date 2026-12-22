// AutentikasiService: aturan kata sandi, verifikasi login, dan hak akses peran.
// Tidak menyentuh database: data pengguna diterima dari pemanggil (repository).
// Keputusan 28: sesi berbasis cookie dan kata sandi di-hash dengan bcrypt.

const bcrypt = require('bcrypt');

const BIAYA_HASH = 12;               // tingkat biaya bcrypt
const PANJANG_MINIMAL_SANDI = 8;
const PANJANG_MAKSIMAL_BYTE = 72;    // bcrypt mengabaikan byte setelah 72

// Tingkat peran. Kepala gizi adalah turunan ahli gizi, jadi tingkatnya lebih
// tinggi dan mewarisi semua hak ahli gizi (keputusan 1, issue #19).
const TINGKAT_PERAN = { ahli_gizi: 1, kepala_gizi: 2 };

// Mengembalikan pesan galat bila kata sandi baru tidak memenuhi aturan,
// atau null bila memenuhi.
function periksaKataSandiBaru(sandi) {
  if (typeof sandi !== 'string' || sandi.length < PANJANG_MINIMAL_SANDI) {
    return `Kata sandi minimal ${PANJANG_MINIMAL_SANDI} karakter.`;
  }
  if (Buffer.byteLength(sandi, 'utf8') > PANJANG_MAKSIMAL_BYTE) {
    return `Kata sandi terlalu panjang (paling banyak ${PANJANG_MAKSIMAL_BYTE} byte).`;
  }
  return null;
}

async function hashKataSandi(sandi) {
  const galat = periksaKataSandiBaru(sandi);
  if (galat) throw new Error(galat);
  return bcrypt.hash(sandi, BIAYA_HASH);
}

async function cocokkanKataSandi(sandi, hash) {
  if (typeof sandi !== 'string' || typeof hash !== 'string' || hash.length === 0) return false;
  return bcrypt.compare(sandi, hash);
}

// Hash pengganti untuk username yang tidak ada, supaya lama proses login sama
// dan orang luar tidak bisa menebak username mana yang terdaftar.
let hashPengganti = null;
async function ambilHashPengganti() {
  if (!hashPengganti) hashPengganti = await bcrypt.hash('pengganti-bukan-kata-sandi', BIAYA_HASH);
  return hashPengganti;
}

// pengguna: keluaran ambilPenggunaByUsername (boleh null).
// Hasil: data pengguna TANPA hash bila login sah, atau null bila username tidak
// ada, kata sandi salah, atau akun nonaktif. Pemanggil menampilkan satu pesan
// yang sama untuk semua kegagalan.
async function verifikasiLogin(pengguna, sandi) {
  if (!pengguna) {
    await cocokkanKataSandi(String(sandi ?? ''), await ambilHashPengganti());
    return null;
  }
  const cocok = await cocokkanKataSandi(sandi, pengguna.hashKataSandi);
  if (!cocok || !pengguna.aktif) return null;
  const { hashKataSandi, ...publik } = pengguna;
  return publik;
}

// true bila peran pengguna boleh membuka fitur yang membutuhkan peranDibutuhkan.
function bolehAkses(peranPengguna, peranDibutuhkan) {
  const dibutuhkan = TINGKAT_PERAN[peranDibutuhkan];
  if (dibutuhkan === undefined) throw new Error(`Peran tidak dikenal: ${peranDibutuhkan}`);
  const dimiliki = TINGKAT_PERAN[peranPengguna];
  return dimiliki !== undefined && dimiliki >= dibutuhkan;
}

module.exports = {
  periksaKataSandiBaru,
  hashKataSandi,
  cocokkanKataSandi,
  verifikasiLogin,
  bolehAkses,
  PANJANG_MINIMAL_SANDI,
};
