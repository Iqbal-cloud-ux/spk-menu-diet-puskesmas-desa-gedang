-- =====================================================================
-- 004_data_uji_sementara.sql
-- DATA SEMENTARA UNTUK MENGUJI MESIN SPK. BUKAN NILAI ASLI.
--
-- WAJIB DIGANTI sebelum pengujian akhir dan sebelum angkanya masuk skripsi:
--   1. target_gizi_kombinasi : seluruh 15 kombinasi diberi komposisi yang SAMA
--      (karbohidrat 55 persen, protein 20 persen, lemak 25 persen, serat 25 g).
--      Nilai aslinya harus ditetapkan ahli gizi per kombinasi penyakit.
--   2. bobot_kriteria        : seluruh bobot diberi 0,2 (rata). Nilai aslinya
--      adalah hasil BWM dari kuesioner pakar untuk tiap kombinasi.
--
-- Karena semua kombinasi memakai angka yang sama, hasil perangkingan belum
-- mencerminkan perbedaan antarpenyakit.
-- Aman dijalankan berulang kali. Menjalankan ulang MENIMPA nilai asli yang
-- sudah dimasukkan, jadi berkas ini jangan dijalankan setelah data asli terisi.
-- =====================================================================

SET NAMES utf8mb4;

INSERT INTO target_gizi_kombinasi
  (id_kombinasi_penyakit, persen_karbohidrat, persen_protein, persen_lemak, serat_gram) VALUES
  (1, 55.00, 20.00, 25.00, 25.0),
  (2, 55.00, 20.00, 25.00, 25.0),
  (3, 55.00, 20.00, 25.00, 25.0),
  (4, 55.00, 20.00, 25.00, 25.0),
  (5, 55.00, 20.00, 25.00, 25.0),
  (6, 55.00, 20.00, 25.00, 25.0),
  (7, 55.00, 20.00, 25.00, 25.0),
  (8, 55.00, 20.00, 25.00, 25.0),
  (9, 55.00, 20.00, 25.00, 25.0),
  (10, 55.00, 20.00, 25.00, 25.0),
  (11, 55.00, 20.00, 25.00, 25.0),
  (12, 55.00, 20.00, 25.00, 25.0),
  (13, 55.00, 20.00, 25.00, 25.0),
  (14, 55.00, 20.00, 25.00, 25.0),
  (15, 55.00, 20.00, 25.00, 25.0)
AS baru
ON DUPLICATE KEY UPDATE
  persen_karbohidrat = baru.persen_karbohidrat, persen_protein = baru.persen_protein,
  persen_lemak = baru.persen_lemak, serat_gram = baru.serat_gram;

INSERT INTO bobot_kriteria (id_kombinasi_penyakit, id_kriteria, bobot) VALUES
  (1, 1, 0.20000),
  (1, 2, 0.20000),
  (1, 3, 0.20000),
  (1, 4, 0.20000),
  (1, 5, 0.20000),
  (2, 1, 0.20000),
  (2, 2, 0.20000),
  (2, 3, 0.20000),
  (2, 4, 0.20000),
  (2, 5, 0.20000),
  (3, 1, 0.20000),
  (3, 2, 0.20000),
  (3, 3, 0.20000),
  (3, 4, 0.20000),
  (3, 5, 0.20000),
  (4, 1, 0.20000),
  (4, 2, 0.20000),
  (4, 3, 0.20000),
  (4, 4, 0.20000),
  (4, 5, 0.20000),
  (5, 1, 0.20000),
  (5, 2, 0.20000),
  (5, 3, 0.20000),
  (5, 4, 0.20000),
  (5, 5, 0.20000),
  (6, 1, 0.20000),
  (6, 2, 0.20000),
  (6, 3, 0.20000),
  (6, 4, 0.20000),
  (6, 5, 0.20000),
  (7, 1, 0.20000),
  (7, 2, 0.20000),
  (7, 3, 0.20000),
  (7, 4, 0.20000),
  (7, 5, 0.20000),
  (8, 1, 0.20000),
  (8, 2, 0.20000),
  (8, 3, 0.20000),
  (8, 4, 0.20000),
  (8, 5, 0.20000),
  (9, 1, 0.20000),
  (9, 2, 0.20000),
  (9, 3, 0.20000),
  (9, 4, 0.20000),
  (9, 5, 0.20000),
  (10, 1, 0.20000),
  (10, 2, 0.20000),
  (10, 3, 0.20000),
  (10, 4, 0.20000),
  (10, 5, 0.20000),
  (11, 1, 0.20000),
  (11, 2, 0.20000),
  (11, 3, 0.20000),
  (11, 4, 0.20000),
  (11, 5, 0.20000),
  (12, 1, 0.20000),
  (12, 2, 0.20000),
  (12, 3, 0.20000),
  (12, 4, 0.20000),
  (12, 5, 0.20000),
  (13, 1, 0.20000),
  (13, 2, 0.20000),
  (13, 3, 0.20000),
  (13, 4, 0.20000),
  (13, 5, 0.20000),
  (14, 1, 0.20000),
  (14, 2, 0.20000),
  (14, 3, 0.20000),
  (14, 4, 0.20000),
  (14, 5, 0.20000),
  (15, 1, 0.20000),
  (15, 2, 0.20000),
  (15, 3, 0.20000),
  (15, 4, 0.20000),
  (15, 5, 0.20000)
AS baru
ON DUPLICATE KEY UPDATE bobot = baru.bobot;
