-- =====================================================================
-- 003_data_sementara.sql
-- NILAI SEMENTARA - WAJIB DIKONFIRMASI AHLI GIZI sebelum dipakai sungguhan.
-- Isinya diambil dari batas klinis umum, belum dicocokkan dengan buku
-- Penuntun Diet dan Terapi Gizi (Persagi dan AsDI, 2025), PAPDI, InaSH,
-- Perkeni, dan PERKI. Setiap nilai diberi catatan sumber yang harus dicek.
-- Aman dijalankan berulang kali.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- Rule-Based lapis 1: ambang penentu kondisi diet.
-- Beberapa baris pada penyakit yang sama digabung dengan ATAU.
-- operator: >=, >, <=, <   |  jenis_kelamin kosong = berlaku untuk semua
-- ---------------------------------------------------------------------
DELETE FROM ambang_kondisi WHERE id > 0;

INSERT INTO ambang_kondisi (id, id_penyakit, id_parameter_biokimia, operator, nilai, jenis_kelamin) VALUES
  -- Hipertensi: sistolik >= 140 ATAU diastolik >= 90 mmHg   [cek: InaSH / PAPDI]
  (1, 1, 1, '>=', 140.0, NULL),
  (2, 1, 2, '>=',  90.0, NULL),
  -- Hiperkolesterol: kolesterol total >= 200 mg/dL           [cek: PERKI 2017 / Perkeni]
  (3, 2, 3, '>=', 200.0, NULL),
  -- Diabetes Mellitus: gula darah >= 200 mg/dL               [cek: jenis sampel, puasa atau sewaktu;
  --   bila gula darah puasa, ambangnya 126 mg/dL. Perlu keputusan ahli gizi]
  (4, 3, 4, '>=', 200.0, NULL),
  -- Gout Arthritis: asam urat > 7,0 (pria) / > 6,0 (wanita)  [cek: Penuntun Diet Gout RSCM-AsDI]
  (5, 4, 5, '>',    7.0, 'L'),
  (6, 4, 5, '>',    6.0, 'P');

-- ---------------------------------------------------------------------
-- Rule-Based lapis 2: batas pantangan (dikelola kepala gizi lewat aplikasi).
-- basis: per_hari | persen_energi | per_100_g
-- ---------------------------------------------------------------------
INSERT INTO batas_pantangan (id_penyakit, id_zat_gizi, nilai, basis) VALUES
  -- Hipertensi: natrium paling banyak 2000 mg per hari       [cek: Diet Garam Rendah, Penuntun Diet]
  (1, 1, 2000.00, 'per_hari'),
  -- Hiperkolesterol: lemak jenuh kurang dari 7 persen energi [cek: PERKI 2017 / PB Perkeni 2015]
  (2, 3,    7.00, 'persen_energi'),
  -- Diabetes Mellitus: gula paling banyak 10 persen energi   [cek: PB Perkeni; ada acuan yang lebih ketat]
  (3, 2,   10.00, 'persen_energi'),
  -- Gout Arthritis: purin paling banyak 150 mg per hari      [cek: Penuntun Diet Gout RSCM-AsDI 2005]
  (4, 4,  150.00, 'per_hari')
AS baru
ON DUPLICATE KEY UPDATE nilai = baru.nilai;
