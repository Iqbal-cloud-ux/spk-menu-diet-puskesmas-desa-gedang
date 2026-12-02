-- =====================================================================
-- 002_data_referensi.sql
-- Data referensi yang sudah pasti. Aman dijalankan berulang kali:
-- tiap baris punya id tetap dan memakai ON DUPLICATE KEY UPDATE.
-- Dijalankan setelah 001_skema.sql.
-- =====================================================================

SET NAMES utf8mb4;

-- Empat penyakit dalam ruang lingkup sistem
INSERT INTO penyakit (id, nama, kode_diet, nama_diet) VALUES
  (1, 'Hipertensi',        'RG',      'Rendah Garam'),
  (2, 'Hiperkolesterol',   'RL',      'Rendah Lemak'),
  (3, 'Diabetes Mellitus', 'DD',      'Rendah Gula'),
  (4, 'Gout Arthritis',    'R.Purin', 'Rendah Purin')
AS baru
ON DUPLICATE KEY UPDATE nama = baru.nama, kode_diet = baru.kode_diet, nama_diet = baru.nama_diet;

-- 15 kombinasi penyakit: 4 tunggal (id 1-4), 6 berpasangan (5-10),
-- 4 bertiga (11-14), 1 berempat (15). Nilai CR diisi belakangan dari hasil BWM.
INSERT INTO kombinasi_penyakit (id) VALUES
  (1),
  (2),
  (3),
  (4),
  (5),
  (6),
  (7),
  (8),
  (9),
  (10),
  (11),
  (12),
  (13),
  (14),
  (15)
ON DUPLICATE KEY UPDATE id = id;

-- Isi tiap kombinasi (penghubung kombinasi dan penyakit)
INSERT IGNORE INTO kombinasi_penyakit_detail (id_kombinasi_penyakit, id_penyakit) VALUES
  (1, 1),
  (2, 2),
  (3, 3),
  (4, 4),
  (5, 1),
  (5, 2),
  (6, 1),
  (6, 3),
  (7, 1),
  (7, 4),
  (8, 2),
  (8, 3),
  (9, 2),
  (9, 4),
  (10, 3),
  (10, 4),
  (11, 1),
  (11, 2),
  (11, 3),
  (12, 1),
  (12, 2),
  (12, 4),
  (13, 1),
  (13, 3),
  (13, 4),
  (14, 2),
  (14, 3),
  (14, 4),
  (15, 1),
  (15, 2),
  (15, 3),
  (15, 4);

-- Lima kriteria MABAC
INSERT INTO kriteria (id, nama, satuan) VALUES
  (1, 'Kalori',       'kkal'),
  (2, 'Karbohidrat',  'g'),
  (3, 'Protein',      'g'),
  (4, 'Lemak',        'g'),
  (5, 'Serat',        'g')
AS baru
ON DUPLICATE KEY UPDATE nama = baru.nama, satuan = baru.satuan;

-- Lima waktu makan (persen energi 25/10/30/10/25, jumlah 100)
-- CATATAN: pembagian persen energi masih menunggu konfirmasi ahli gizi.
INSERT INTO waktu_makan (id, nama, urutan, persen_energi) VALUES
  (1, 'Sarapan',         1, 25.00),
  (2, 'Selingan Pagi',   2, 10.00),
  (3, 'Makan Siang',     3, 30.00),
  (4, 'Selingan Sore',   4, 10.00),
  (5, 'Makan Malam',     5, 25.00)
AS baru
ON DUPLICATE KEY UPDATE nama = baru.nama, urutan = baru.urutan, persen_energi = baru.persen_energi;

-- Tingkat aktivitas (pengali Harris-Benedict). Batas pengurangan porsi
-- dibiarkan kosong sampai ditetapkan ahli gizi.
INSERT INTO tingkat_aktivitas (id, nama, pengali) VALUES
  (1, 'Rendah', 1.375),
  (2, 'Sedang', 1.550),
  (3, 'Tinggi', 1.725)
AS baru
ON DUPLICATE KEY UPDATE nama = baru.nama, pengali = baru.pengali;

-- Alergen baku (kepala gizi dapat menambah lewat aplikasi)
INSERT INTO alergen (id, nama) VALUES
  (1, 'Telur'),
  (2, 'Susu sapi'),
  (3, 'Kacang tanah'),
  (4, 'Kedelai'),
  (5, 'Ikan'),
  (6, 'Udang dan kerang-kerangan'),
  (7, 'Gandum')
AS baru
ON DUPLICATE KEY UPDATE nama = baru.nama;

-- Parameter biokimia yang dibaca Rule-Based lapis 1
INSERT INTO parameter_biokimia (id, kode, nama, satuan) VALUES
  (1, 'td_sistolik',  'Tekanan Darah Sistolik',  'mmHg'),
  (2, 'td_diastolik', 'Tekanan Darah Diastolik', 'mmHg'),
  (3, 'kolesterol',   'Kolesterol Total',        'mg/dL'),
  (4, 'gula_darah',   'Gula Darah',              'mg/dL'),
  (5, 'asam_urat',    'Asam Urat',               'mg/dL')
AS baru
ON DUPLICATE KEY UPDATE kode = baru.kode, nama = baru.nama, satuan = baru.satuan;

-- Zat gizi yang dibatasi pada pantangan (Rule-Based lapis 2)
INSERT INTO zat_gizi (id, kode, nama, satuan) VALUES
  (1, 'natrium',     'Natrium',      'mg'),
  (2, 'gula',        'Gula',         'g'),
  (3, 'lemak_jenuh', 'Lemak Jenuh',  'g'),
  (4, 'purin',       'Purin',        'mg')
AS baru
ON DUPLICATE KEY UPDATE kode = baru.kode, nama = baru.nama, satuan = baru.satuan;

-- Koefisien rumus kalori Harris-Benedict revisi 1984 (Roza dan Shizgal)
--   Pria   : 88,362  + 13,397 x BB + 4,799 x TB - 5,677 x umur
--   Wanita : 447,593 +  9,247 x BB + 3,098 x TB - 4,330 x umur
-- BB dalam kg, TB dalam cm, umur dalam tahun. Koefisien umur disimpan positif
-- dan DIKURANGKAN oleh aplikasi.
-- Ambang validasi: toleransi harian 10 persen, per waktu makan 15 persen,
-- jumlah menu minimal per waktu makan 7 (di bawah itu hanya peringatan).
INSERT INTO parameter_sistem (kunci, nilai, keterangan) VALUES
  ('hb_pria_konstanta',   88.362000, 'Harris-Benedict 1984, konstanta pria'),
  ('hb_pria_bb',          13.397000, 'Harris-Benedict 1984, koefisien BB (kg) pria'),
  ('hb_pria_tb',           4.799000, 'Harris-Benedict 1984, koefisien TB (cm) pria'),
  ('hb_pria_umur',         5.677000, 'Harris-Benedict 1984, koefisien umur pria (dikurangkan)'),
  ('hb_wanita_konstanta', 447.593000, 'Harris-Benedict 1984, konstanta wanita'),
  ('hb_wanita_bb',         9.247000, 'Harris-Benedict 1984, koefisien BB (kg) wanita'),
  ('hb_wanita_tb',         3.098000, 'Harris-Benedict 1984, koefisien TB (cm) wanita'),
  ('hb_wanita_umur',       4.330000, 'Harris-Benedict 1984, koefisien umur wanita (dikurangkan)'),
  ('toleransi_harian_persen',      10.000000, 'Toleransi selisih energi dan makro terhadap target harian (persen)'),
  ('toleransi_waktu_makan_persen', 15.000000, 'Toleransi selisih energi dan makro terhadap target per waktu makan (persen)'),
  ('ambang_minimal_menu',           7.000000, 'Jumlah menu lolos minimal per waktu makan; di bawahnya hanya peringatan')
AS baru
ON DUPLICATE KEY UPDATE nilai = baru.nilai, keterangan = baru.keterangan;
