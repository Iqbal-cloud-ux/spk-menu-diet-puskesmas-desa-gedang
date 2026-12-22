// Pengujian HTTP autentikasi: aplikasi dinyalakan sementara di port acak,
// memakai repository pengguna tiruan (tanpa database) dan data fiktif.
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatApp } = require('../src/app');
const { hashKataSandi } = require('../src/services/autentikasiService');
const { wajibMasuk, wajibPeran } = require('../src/middleware/autentikasi');

const SANDI_UJI = 'sandi-uji-fiktif-123';
const RAHASIA_UJI = 'rahasia-sesi-khusus-pengujian-bukan-asli-0123456789';

let server;
let alamat;
const akun = new Map(); // username -> akun fiktif (dengan hash)

const repoTiruan = {
  async ambilPenggunaByUsername(username) {
    return akun.get(username) || null;
  },
  async ambilPenggunaById(id) {
    const a = [...akun.values()].find((x) => x.id === id);
    if (!a) return null;
    const { hashKataSandi, ...publik } = a;
    return publik;
  },
};

test.before(async () => {
  const hash = await hashKataSandi(SANDI_UJI);
  akun.set('kepala_uji', { id: 1, nama: 'Kepala Uji', username: 'kepala_uji', peran: 'kepala_gizi', aktif: true, hashKataSandi: hash });
  akun.set('ahli_uji', { id: 2, nama: 'Ahli Uji', username: 'ahli_uji', peran: 'ahli_gizi', aktif: true, hashKataSandi: hash });
  akun.set('nonaktif_uji', { id: 3, nama: 'Nonaktif Uji', username: 'nonaktif_uji', peran: 'ahli_gizi', aktif: false, hashKataSandi: hash });

  const app = buatApp({
    rahasiaSesi: RAHASIA_UJI,
    repoPengguna: repoTiruan,
    db: { query: async () => [[{ 1: 1 }], []] },
    // Route contoh untuk menguji pembatasan peran.
    pasangRuteTambahan(a) {
      a.get('/uji/ahli', wajibMasuk, wajibPeran('ahli_gizi'), (req, res) => res.json({ ok: true }));
      a.get('/uji/kepala', wajibMasuk, wajibPeran('kepala_gizi'), (req, res) => res.json({ ok: true }));
    },
  });
  await new Promise((selesai) => { server = app.listen(0, selesai); });
  alamat = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => new Promise((selesai) => server.close(selesai)));

// Pembantu permintaan. cookie: teks cookie sesi (boleh kosong).
async function kirim(metode, jalur, { body, cookie } = {}) {
  const res = await fetch(alamat + jalur, {
    method: metode,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie();
  return { status: res.status, data: await res.json(), setCookie };
}

async function masukSebagai(username) {
  const r = await kirim('POST', '/api/autentikasi/masuk', { body: { username, kataSandi: SANDI_UJI } });
  assert.equal(r.status, 200);
  return r.setCookie[0].split(';')[0]; // "spk.sid=..."
}

// ---------------------------------------------------------------------
test('buatApp tanpa rahasia sesi yang cukup panjang ditolak', () => {
  assert.throws(() => buatApp({}), /SESSION_SECRET wajib diisi/);
  assert.throws(() => buatApp({ rahasiaSesi: 'pendek' }), /SESSION_SECRET wajib diisi/);
});

test('/api/health tetap terbuka tanpa masuk', async () => {
  const r = await kirim('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'ok');
});

test('masuk tanpa isian ditolak 400', async () => {
  const r = await kirim('POST', '/api/autentikasi/masuk', { body: { username: '' } });
  assert.equal(r.status, 400);
});

test('sandi salah, username tidak ada, dan akun nonaktif memberi pesan yang sama', async () => {
  const salah = await kirim('POST', '/api/autentikasi/masuk', { body: { username: 'ahli_uji', kataSandi: 'sandi-salah-fiktif' } });
  const tidakAda = await kirim('POST', '/api/autentikasi/masuk', { body: { username: 'tidak_ada', kataSandi: SANDI_UJI } });
  const nonaktif = await kirim('POST', '/api/autentikasi/masuk', { body: { username: 'nonaktif_uji', kataSandi: SANDI_UJI } });
  for (const r of [salah, tidakAda, nonaktif]) {
    assert.equal(r.status, 401);
    assert.equal(r.data.pesan, 'Username atau kata sandi salah.');
    assert.equal(r.setCookie.length, 0);
  }
});

test('masuk sah: cookie httpOnly dan SameSite=Lax, tanpa hash di jawaban', async () => {
  const r = await kirim('POST', '/api/autentikasi/masuk', { body: { username: 'Ahli_Uji ', kataSandi: SANDI_UJI } });
  assert.equal(r.status, 200);
  assert.equal(r.data.pengguna.username, 'ahli_uji');
  assert.equal('hashKataSandi' in r.data.pengguna, false);
  assert.match(r.setCookie[0], /^spk\.sid=/);
  assert.match(r.setCookie[0], /HttpOnly/);
  assert.match(r.setCookie[0], /SameSite=Lax/);
});

test('/saya: tanpa cookie 401, dengan cookie mengembalikan pengguna', async () => {
  assert.equal((await kirim('GET', '/api/autentikasi/saya')).status, 401);
  const cookie = await masukSebagai('ahli_uji');
  const r = await kirim('GET', '/api/autentikasi/saya', { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.data.pengguna.id, 2);
});

test('keluar menghapus sesi di server: cookie lama tidak berlaku lagi', async () => {
  const cookie = await masukSebagai('ahli_uji');
  assert.equal((await kirim('POST', '/api/autentikasi/keluar', { cookie })).status, 200);
  assert.equal((await kirim('GET', '/api/autentikasi/saya', { cookie })).status, 401);
});

test('akun yang dinonaktifkan saat sesi aktif langsung terputus', async () => {
  const cookie = await masukSebagai('ahli_uji');
  akun.get('ahli_uji').aktif = false;
  try {
    const r = await kirim('GET', '/api/autentikasi/saya', { cookie });
    assert.equal(r.status, 401);
    assert.match(r.data.pesan, /Sesi tidak berlaku/);
  } finally {
    akun.get('ahli_uji').aktif = true;
  }
});

test('hak akses: ahli gizi ditolak di fitur kepala gizi, kepala gizi mewarisi fitur ahli gizi', async () => {
  const cookieAhli = await masukSebagai('ahli_uji');
  const cookieKepala = await masukSebagai('kepala_uji');
  assert.equal((await kirim('GET', '/uji/ahli', { cookie: cookieAhli })).status, 200);
  assert.equal((await kirim('GET', '/uji/kepala', { cookie: cookieAhli })).status, 403);
  assert.equal((await kirim('GET', '/uji/ahli', { cookie: cookieKepala })).status, 200);
  assert.equal((await kirim('GET', '/uji/kepala', { cookie: cookieKepala })).status, 200);
  assert.equal((await kirim('GET', '/uji/kepala')).status, 401);
});
