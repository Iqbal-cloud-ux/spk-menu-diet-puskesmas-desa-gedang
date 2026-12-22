const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ambilPenggunaByUsername,
  ambilPenggunaById,
  buatPengguna,
} = require('../src/repositories/penggunaRepository');

// Objek tiruan pengganti pool. Mencatat SQL dan parameter.
function dbTiruan(hasilQuery) {
  const panggilan = [];
  return {
    panggilan,
    query: async (sql, params) => {
      panggilan.push({ sql, params });
      return [hasilQuery, []];
    },
  };
}

// Akun fiktif. Hash di bawah hanya teks contoh, bukan hash kata sandi sungguhan.
const barisAkun = {
  id: 1, nama: 'Ahli Gizi Contoh', username: 'gizi_contoh',
  password: '$2b$12$contohhashbukanasli', peran: 'kepala_gizi', aktif: 1,
};

test('ambil by username: menyertakan hash, aktif jadi boolean, username lewat parameter', async () => {
  const db = dbTiruan([barisAkun]);
  assert.deepEqual(await ambilPenggunaByUsername('gizi_contoh', db), {
    id: 1, nama: 'Ahli Gizi Contoh', username: 'gizi_contoh', peran: 'kepala_gizi',
    aktif: true, hashKataSandi: '$2b$12$contohhashbukanasli',
  });
  assert.match(db.panggilan[0].sql, /username = \?/);
  assert.deepEqual(db.panggilan[0].params, ['gizi_contoh']);
});

test('ambil by username: tidak ada menghasilkan null', async () => {
  assert.equal(await ambilPenggunaByUsername('tidak_ada', dbTiruan([])), null);
});

test('ambil by id: tanpa kata sandi, akun nonaktif terbaca false', async () => {
  const db = dbTiruan([{ ...barisAkun, aktif: 0 }]);
  const hasil = await ambilPenggunaById(1, db);
  assert.equal(hasil.aktif, false);
  assert.equal('hashKataSandi' in hasil, false);
  assert.equal('password' in hasil, false);
  assert.doesNotMatch(db.panggilan[0].sql, /password/);
});

test('buat pengguna: semua nilai lewat parameter dan id baru dikembalikan', async () => {
  const db = dbTiruan({ insertId: 3 });
  const id = await buatPengguna(
    { nama: 'Ahli Gizi Dua', username: 'gizi_dua', hashKataSandi: '$2b$12$contoh', peran: 'ahli_gizi' }, db
  );
  assert.equal(id, 3);
  assert.deepEqual(db.panggilan[0].params, ['Ahli Gizi Dua', 'gizi_dua', '$2b$12$contoh', 'ahli_gizi']);
  assert.match(db.panggilan[0].sql, /VALUES \(\?, \?, \?, \?, TRUE\)/);
});
