const test = require('node:test');
const assert = require('node:assert/strict');
const {
  periksaKataSandiBaru,
  hashKataSandi,
  cocokkanKataSandi,
  verifikasiLogin,
  bolehAkses,
} = require('../src/services/autentikasiService');

// Kata sandi fiktif khusus pengujian.
const SANDI_UJI = 'sandi-uji-fiktif-123';

test('aturan kata sandi baru: terlalu pendek dan terlalu panjang ditolak', () => {
  assert.match(periksaKataSandiBaru('pendek'), /minimal 8/);
  assert.match(periksaKataSandiBaru(undefined), /minimal 8/);
  assert.match(periksaKataSandiBaru('a'.repeat(73)), /terlalu panjang/);
  assert.equal(periksaKataSandiBaru('cukup-panjang'), null);
});

test('hash bukan teks asli dan hanya cocok dengan kata sandi yang benar', async () => {
  const hash = await hashKataSandi(SANDI_UJI);
  assert.notEqual(hash, SANDI_UJI);
  assert.match(hash, /^\$2b\$12\$/);
  assert.equal(await cocokkanKataSandi(SANDI_UJI, hash), true);
  assert.equal(await cocokkanKataSandi('sandi-salah-fiktif', hash), false);
  await assert.rejects(() => hashKataSandi('pendek'), /minimal 8/);
});

test('cocokkan dengan hash kosong atau bukan teks menghasilkan false', async () => {
  assert.equal(await cocokkanKataSandi(SANDI_UJI, ''), false);
  assert.equal(await cocokkanKataSandi(SANDI_UJI, null), false);
  assert.equal(await cocokkanKataSandi(undefined, '$2b$12$abc'), false);
});

test('verifikasi login: sah menghasilkan pengguna tanpa hash, gagal menghasilkan null', async () => {
  const hash = await hashKataSandi(SANDI_UJI);
  const akun = { id: 1, nama: 'Contoh', username: 'gizi_contoh', peran: 'ahli_gizi', aktif: true, hashKataSandi: hash };

  const sah = await verifikasiLogin(akun, SANDI_UJI);
  assert.deepEqual(sah, { id: 1, nama: 'Contoh', username: 'gizi_contoh', peran: 'ahli_gizi', aktif: true });

  assert.equal(await verifikasiLogin(akun, 'sandi-salah-fiktif'), null);           // sandi salah
  assert.equal(await verifikasiLogin({ ...akun, aktif: false }, SANDI_UJI), null); // akun nonaktif
  assert.equal(await verifikasiLogin(null, SANDI_UJI), null);                      // username tidak ada
});

test('hak akses: kepala gizi mewarisi ahli gizi, tidak sebaliknya', () => {
  assert.equal(bolehAkses('ahli_gizi', 'ahli_gizi'), true);
  assert.equal(bolehAkses('kepala_gizi', 'ahli_gizi'), true);
  assert.equal(bolehAkses('kepala_gizi', 'kepala_gizi'), true);
  assert.equal(bolehAkses('ahli_gizi', 'kepala_gizi'), false);
  assert.equal(bolehAkses(undefined, 'ahli_gizi'), false);
  assert.equal(bolehAkses('pasien', 'ahli_gizi'), false);
  assert.throws(() => bolehAkses('ahli_gizi', 'admin'), /Peran tidak dikenal/);
});
