// Skrip pembuatan akun dari terminal (terutama akun kepala gizi pertama).
// Jalankan dari folder backend:  node scripts/buatAkun.js
// Kata sandi diketik tersembunyi dan hanya hash bcrypt-nya yang disimpan.
// Kata sandi tidak pernah ditulis ke berkas atau ditampilkan.

const readline = require('node:readline/promises');
const pool = require('../src/config/database');
const { buatPengguna } = require('../src/repositories/penggunaRepository');
const {
  periksaKataSandiBaru, hashKataSandi, PANJANG_MINIMAL_SANDI,
} = require('../src/services/autentikasiService');

const POLA_USERNAME = /^[a-z0-9_.]{3,50}$/;

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });

// Menyembunyikan ketikan saat kata sandi dimasukkan.
let sembunyikan = false;
rl._writeToOutput = function tulis(teks) {
  if (!sembunyikan) rl.output.write(teks);
};

async function tanya(pertanyaan) {
  return (await rl.question(pertanyaan)).trim();
}

async function tanyaRahasia(pertanyaan) {
  rl.output.write(pertanyaan);
  sembunyikan = true;
  const jawaban = await rl.question('');
  sembunyikan = false;
  rl.output.write('\n');
  return jawaban;
}

async function utama() {
  if (!process.stdin.isTTY) {
    throw new Error('Jalankan skrip ini langsung di terminal agar kata sandi tersembunyi.');
  }
  console.log('Pembuatan akun SPK Menu Diet\n');

  const nama = await tanya('Nama lengkap: ');
  if (nama.length === 0 || nama.length > 100) throw new Error('Nama wajib diisi, paling panjang 100 karakter.');

  const username = (await tanya('Username (huruf kecil, angka, titik, garis bawah): ')).toLowerCase();
  if (!POLA_USERNAME.test(username)) {
    throw new Error('Username harus 3 sampai 50 karakter: huruf kecil, angka, titik, atau garis bawah.');
  }

  const pilihan = await tanya('Peran (1 = kepala gizi, 2 = ahli gizi): ');
  const peran = { 1: 'kepala_gizi', 2: 'ahli_gizi' }[pilihan];
  if (!peran) throw new Error('Pilihan peran harus 1 atau 2.');

  const sandi = await tanyaRahasia(`Kata sandi (minimal ${PANJANG_MINIMAL_SANDI} karakter): `);
  const galatSandi = periksaKataSandiBaru(sandi);
  if (galatSandi) throw new Error(galatSandi);
  const ulang = await tanyaRahasia('Ulangi kata sandi: ');
  if (sandi !== ulang) throw new Error('Kedua kata sandi tidak sama.');

  const hash = await hashKataSandi(sandi);
  try {
    const id = await buatPengguna({ nama, username, hashKataSandi: hash, peran });
    console.log(`\nAkun dibuat: id ${id}, username ${username}, peran ${peran}.`);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new Error(`Username ${username} sudah dipakai.`);
    throw err;
  }
}

utama()
  .catch((err) => {
    console.error(`\nGagal: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await pool.end();
  });
