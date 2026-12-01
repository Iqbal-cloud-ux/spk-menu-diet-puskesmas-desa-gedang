-- =====================================================================
-- SPK Menu Diet Puskesmas Desa Gedang
-- Skema basis data (MySQL 8.4) - dibuat dari erd_spk_menu_diet_v3.dbml
-- 25 tabel. Kunci asing dipasang di akhir berkas.
-- Jalankan sekali pada basis data kosong (spk_menu_diet).
-- =====================================================================

SET NAMES utf8mb4;

CREATE TABLE `pengguna` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(100) NOT NULL,
  `username` varchar(50) UNIQUE NOT NULL,
  `password` varchar(255) NOT NULL COMMENT 'Hasil hash, bukan teks asli',
  `peran` ENUM ('ahli_gizi', 'kepala_gizi') NOT NULL,
  `aktif` boolean NOT NULL DEFAULT true
);

CREATE TABLE `pasien` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nik_terenkripsi` varchar(255) NOT NULL COMMENT 'AES-256-GCM, memuat IV dan tag',
  `nik_hash` char(64) UNIQUE NOT NULL COMMENT 'HMAC-SHA256, dipakai untuk mencari pasien lama',
  `nama` varchar(100) NOT NULL,
  `jenis_kelamin` ENUM ('L', 'P') NOT NULL,
  `alamat` varchar(255) COMMENT 'Boleh kosong'
);

CREATE TABLE `tingkat_aktivitas` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(30) NOT NULL COMMENT 'Rendah, sedang, tinggi',
  `pengali` decimal(4,3) NOT NULL COMMENT '1,375 / 1,55 / 1,725',
  `batas_pengurangan_porsi_persen` decimal(5,2) COMMENT 'Boleh kosong sementara, menunggu ahli gizi'
);

CREATE TABLE `konsultasi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_pasien` int NOT NULL,
  `id_pengguna` int NOT NULL COMMENT 'Ahli gizi yang menangani',
  `id_kombinasi_penyakit` int NOT NULL COMMENT 'Kombinasi kondisi yang terdeteksi',
  `id_tingkat_aktivitas` int NOT NULL,
  `tanggal` datetime NOT NULL,
  `umur` int NOT NULL,
  `bb` decimal(5,2) NOT NULL,
  `tb` decimal(5,2) NOT NULL,
  `td_sistolik` int COMMENT 'Boleh kosong',
  `td_diastolik` int COMMENT 'Boleh kosong',
  `kolesterol` decimal(5,1) COMMENT 'Boleh kosong',
  `gula_darah` decimal(5,1) COMMENT 'Boleh kosong',
  `asam_urat` decimal(4,1) COMMENT 'Boleh kosong',
  `bmr` decimal(7,2) NOT NULL,
  `kalori_total` decimal(7,2) NOT NULL,
  `keterangan` text COMMENT 'Boleh kosong'
);

CREATE TABLE `log_konsultasi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_konsultasi` int NOT NULL,
  `id_pengguna` int NOT NULL,
  `waktu` datetime NOT NULL,
  `jenis_perubahan` ENUM ('perbaiki_data', 'ganti_menu') NOT NULL,
  `data_sebelum` json COMMENT 'Isi sebelum perubahan'
);

CREATE TABLE `penyakit` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(50) UNIQUE NOT NULL COMMENT 'Hipertensi, Hiperkolesterol, Diabetes Mellitus, Gout Arthritis',
  `kode_diet` varchar(10) UNIQUE NOT NULL COMMENT 'RG, RL, DD, R.Purin',
  `nama_diet` varchar(50) UNIQUE NOT NULL COMMENT 'Rendah Garam, Rendah Lemak, Rendah Gula, Rendah Purin'
);

CREATE TABLE `kombinasi_penyakit` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nilai_cr` decimal(4,3) COMMENT 'Opsional. Consistency Ratio hasil BWM, untuk dokumentasi'
);

CREATE TABLE `kombinasi_penyakit_detail` (
  `id_kombinasi_penyakit` int NOT NULL,
  `id_penyakit` int NOT NULL,
  PRIMARY KEY (`id_kombinasi_penyakit`, `id_penyakit`)
);

CREATE TABLE `kriteria` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(30) UNIQUE NOT NULL COMMENT 'Kalori, karbohidrat, protein, lemak, serat',
  `satuan` varchar(10) NOT NULL COMMENT 'kkal atau g'
);

CREATE TABLE `bobot_kriteria` (
  `id_kombinasi_penyakit` int NOT NULL,
  `id_kriteria` int NOT NULL,
  `bobot` decimal(6,5) NOT NULL COMMENT 'Hasil BWM, dihitung di luar sistem',
  PRIMARY KEY (`id_kombinasi_penyakit`, `id_kriteria`)
);

CREATE TABLE `target_gizi_kombinasi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_kombinasi_penyakit` int UNIQUE NOT NULL,
  `persen_karbohidrat` decimal(5,2) NOT NULL,
  `persen_protein` decimal(5,2) NOT NULL,
  `persen_lemak` decimal(5,2) NOT NULL,
  `serat_gram` decimal(5,1) NOT NULL COMMENT 'Gram per hari'
);

CREATE TABLE `target_gizi_konsultasi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_konsultasi` int NOT NULL,
  `id_waktu_makan` int NOT NULL,
  `id_kriteria` int NOT NULL,
  `nilai_target` decimal(8,2) NOT NULL
);

CREATE TABLE `parameter_biokimia` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `kode` varchar(20) UNIQUE NOT NULL COMMENT 'td_sistolik, td_diastolik, kolesterol, gula_darah, asam_urat',
  `nama` varchar(50) NOT NULL,
  `satuan` varchar(15) NOT NULL COMMENT 'mmHg atau mg/dL'
);

CREATE TABLE `zat_gizi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `kode` varchar(20) UNIQUE NOT NULL COMMENT 'natrium, gula, lemak_jenuh, purin',
  `nama` varchar(50) NOT NULL,
  `satuan` varchar(15) NOT NULL COMMENT 'mg atau g'
);

CREATE TABLE `ambang_kondisi` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_penyakit` int NOT NULL,
  `id_parameter_biokimia` int NOT NULL,
  `operator` varchar(2) NOT NULL COMMENT 'Salah satu dari >=, >, <=, <',
  `nilai` decimal(6,1) NOT NULL COMMENT 'Satuan mengikuti parameter_biokimia',
  `jenis_kelamin` ENUM ('L', 'P') COMMENT 'Boleh kosong = berlaku untuk semua'
);

CREATE TABLE `batas_pantangan` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_penyakit` int NOT NULL,
  `id_zat_gizi` int NOT NULL,
  `nilai` decimal(8,2) NOT NULL COMMENT 'Satuan mengikuti zat_gizi dan basis',
  `basis` ENUM ('per_hari', 'persen_energi', 'per_100_g') NOT NULL
);

CREATE TABLE `parameter_sistem` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `kunci` varchar(50) UNIQUE NOT NULL COMMENT 'Contoh: koefisien Harris-Benedict pria dan wanita',
  `nilai` decimal(12,6) NOT NULL,
  `keterangan` varchar(255)
);

CREATE TABLE `waktu_makan` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(20) UNIQUE NOT NULL COMMENT 'Sarapan, Selingan Pagi, Makan Siang, Selingan Sore, Makan Malam',
  `urutan` tinyint UNIQUE NOT NULL COMMENT '1 sampai 5, urutan tampil dan urutan hari',
  `persen_energi` decimal(5,2) NOT NULL COMMENT '25 / 10 / 30 / 10 / 25, jumlah harus 100 (dicek di aplikasi)'
);

CREATE TABLE `menu` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(150) NOT NULL,
  `deskripsi` text COMMENT 'Boleh kosong. Isi hidangan dan ukuran porsi',
  `kalori` decimal(8,2) NOT NULL COMMENT 'kkal',
  `karbohidrat` decimal(8,2) NOT NULL COMMENT 'g',
  `protein` decimal(8,2) NOT NULL COMMENT 'g',
  `lemak` decimal(8,2) NOT NULL COMMENT 'g',
  `serat` decimal(8,2) NOT NULL COMMENT 'g',
  `natrium` decimal(8,2) NOT NULL COMMENT 'mg',
  `gula` decimal(8,2) NOT NULL COMMENT 'g',
  `lemak_jenuh` decimal(8,2) NOT NULL COMMENT 'g',
  `purin` decimal(8,2) NOT NULL COMMENT 'mg',
  `aktif` boolean NOT NULL DEFAULT true
);

CREATE TABLE `menu_waktu_makan` (
  `id_menu` int NOT NULL,
  `id_waktu_makan` int NOT NULL,
  PRIMARY KEY (`id_menu`, `id_waktu_makan`)
);

CREATE TABLE `alergen` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `nama` varchar(50) UNIQUE NOT NULL
);

CREATE TABLE `konsultasi_alergen` (
  `id_konsultasi` int NOT NULL,
  `id_alergen` int NOT NULL,
  PRIMARY KEY (`id_konsultasi`, `id_alergen`)
);

CREATE TABLE `menu_alergen` (
  `id_menu` int NOT NULL,
  `id_alergen` int NOT NULL,
  PRIMARY KEY (`id_menu`, `id_alergen`)
);

CREATE TABLE `jadwal` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_konsultasi` int UNIQUE NOT NULL,
  `dibuat_pada` datetime NOT NULL,
  `status` ENUM ('menunggu_persetujuan', 'disetujui') NOT NULL DEFAULT 'menunggu_persetujuan',
  `id_penyetuju` int COMMENT 'Ahli gizi yang menyetujui. Kosong selama belum disetujui',
  `disetujui_pada` datetime COMMENT 'Kosong selama belum disetujui'
);

CREATE TABLE `detail_jadwal` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `id_jadwal` int NOT NULL,
  `hari` tinyint NOT NULL COMMENT '1 sampai 7',
  `id_waktu_makan` int NOT NULL,
  `id_menu` int NOT NULL,
  `persen_porsi` decimal(5,2) NOT NULL DEFAULT 100,
  `diganti_ahli_gizi` boolean NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX `target_gizi_konsultasi_index_0` ON `target_gizi_konsultasi` (`id_konsultasi`, `id_waktu_makan`, `id_kriteria`);

CREATE UNIQUE INDEX `batas_pantangan_index_1` ON `batas_pantangan` (`id_penyakit`, `id_zat_gizi`, `basis`);

CREATE UNIQUE INDEX `detail_jadwal_index_2` ON `detail_jadwal` (`id_jadwal`, `hari`, `id_waktu_makan`);

CREATE UNIQUE INDEX `detail_jadwal_index_3` ON `detail_jadwal` (`id_jadwal`, `hari`, `id_menu`);

ALTER TABLE `pengguna` COMMENT = 'Dua peran: ahli gizi dan kepala gizi. Akun dibuat oleh kepala gizi.';

ALTER TABLE `pasien` COMMENT = 'NIK hanya tampil sebagian di layar. Umur, BB, dan TB disimpan di konsultasi.';

ALTER TABLE `tingkat_aktivitas` COMMENT = 'Pengali Harris-Benedict dan batas pengurangan porsi menurut tingkat aktivitas. Diisi pengembang.';

ALTER TABLE `konsultasi` COMMENT = 'Kunjungan baru membuat konsultasi baru. Tersimpan hanya bila jadwal berhasil dibuat. Aturan minimal satu hasil biokimia terisi ada di validasi aplikasi.';

ALTER TABLE `log_konsultasi` COMMENT = 'Dicatat otomatis saat perbaiki data atau ganti menu. Tidak punya tampilan.';

ALTER TABLE `penyakit` COMMENT = 'Empat penyakit tidak menular dalam ruang lingkup sistem.';

ALTER TABLE `kombinasi_penyakit` COMMENT = '15 kombinasi dari 4 penyakit (4 tunggal, 6 berpasangan, 4 bertiga, 1 berempat). Nama kombinasi tidak disimpan, disusun dari kombinasi_penyakit_detail saat ditampilkan. Diisi pengembang.';

ALTER TABLE `kombinasi_penyakit_detail` COMMENT = 'Penghubung banyak-ke-banyak antara kombinasi dan penyakit.';

ALTER TABLE `kriteria` COMMENT = 'Lima kriteria nutrisi untuk perangkingan MABAC.';

ALTER TABLE `bobot_kriteria` COMMENT = 'Bobot diisi pengembang dari kuesioner. Sistem hanya mengambil bobot, tidak menghitung BWM.';

ALTER TABLE `target_gizi_kombinasi` COMMENT = 'Jumlah tiga persen harus 100 (dicek di aplikasi). Diisi setelah ditetapkan ahli gizi.';

ALTER TABLE `target_gizi_konsultasi` COMMENT = 'Target gizi personal per kriteria per waktu makan, hasil perhitungan tiap konsultasi.';

ALTER TABLE `parameter_biokimia` COMMENT = 'Daftar parameter biokimia beserta satuannya. Diisi pengembang.';

ALTER TABLE `zat_gizi` COMMENT = 'Zat yang dibatasi pada pantangan beserta satuannya. Diisi pengembang.';

ALTER TABLE `ambang_kondisi` COMMENT = 'Rule-Based lapis 1. Beberapa baris pada penyakit yang sama digabung dengan ATAU. Diisi pengembang.';

ALTER TABLE `batas_pantangan` COMMENT = 'Rule-Based lapis 2. Dikelola kepala gizi. Batas per waktu makan diturunkan dari persen_energi.';

ALTER TABLE `parameter_sistem` COMMENT = 'Koefisien rumus kalori dan ambang validasi: toleransi_harian_persen (10), toleransi_waktu_makan_persen (15), ambang_minimal_menu (7). Diisi pengembang.';

ALTER TABLE `waktu_makan` COMMENT = 'Lima waktu makan, termasuk dua selingan.';

ALTER TABLE `menu` COMMENT = 'Menu = kombinasi hidangan. Sembilan nilai gizi wajib terisi dan tidak negatif (dicek di aplikasi). Dinonaktifkan, tidak dihapus.';

ALTER TABLE `menu_waktu_makan` COMMENT = 'Satu menu boleh dipakai di beberapa waktu makan.';

ALTER TABLE `alergen` COMMENT = 'Daftar baku: telur, susu sapi, kacang tanah, kedelai, ikan, udang dan kerang-kerangan, gandum. Kepala gizi bisa menambah.';

ALTER TABLE `konsultasi_alergen` COMMENT = 'Alergi pasien yang diinput per konsultasi.';

ALTER TABLE `menu_alergen` COMMENT = 'Alergen yang terkandung dalam menu. Boleh tidak ada.';

ALTER TABLE `jadwal` COMMENT = 'Satu konsultasi punya satu jadwal 7 hari. Jadwal baru dicetak setelah disetujui ahli gizi. Perbaiki data membuat ulang jadwal.';

ALTER TABLE `detail_jadwal` COMMENT = 'Satu baris per hari per waktu makan (7 hari x 5 waktu = 35 baris). persen_porsi kurang dari 100 bila porsi dikurangi. Pasangan (id_menu, id_waktu_makan) harus ada di menu_waktu_makan.';

ALTER TABLE `konsultasi` ADD FOREIGN KEY (`id_pasien`) REFERENCES `pasien` (`id`);

ALTER TABLE `konsultasi` ADD FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`);

ALTER TABLE `konsultasi` ADD FOREIGN KEY (`id_kombinasi_penyakit`) REFERENCES `kombinasi_penyakit` (`id`);

ALTER TABLE `konsultasi` ADD FOREIGN KEY (`id_tingkat_aktivitas`) REFERENCES `tingkat_aktivitas` (`id`);

ALTER TABLE `log_konsultasi` ADD FOREIGN KEY (`id_konsultasi`) REFERENCES `konsultasi` (`id`);

ALTER TABLE `log_konsultasi` ADD FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`);

ALTER TABLE `kombinasi_penyakit_detail` ADD FOREIGN KEY (`id_kombinasi_penyakit`) REFERENCES `kombinasi_penyakit` (`id`);

ALTER TABLE `kombinasi_penyakit_detail` ADD FOREIGN KEY (`id_penyakit`) REFERENCES `penyakit` (`id`);

ALTER TABLE `bobot_kriteria` ADD FOREIGN KEY (`id_kombinasi_penyakit`) REFERENCES `kombinasi_penyakit` (`id`);

ALTER TABLE `bobot_kriteria` ADD FOREIGN KEY (`id_kriteria`) REFERENCES `kriteria` (`id`);

ALTER TABLE `target_gizi_kombinasi` ADD FOREIGN KEY (`id_kombinasi_penyakit`) REFERENCES `kombinasi_penyakit` (`id`);

ALTER TABLE `target_gizi_konsultasi` ADD FOREIGN KEY (`id_konsultasi`) REFERENCES `konsultasi` (`id`);

ALTER TABLE `target_gizi_konsultasi` ADD FOREIGN KEY (`id_waktu_makan`) REFERENCES `waktu_makan` (`id`);

ALTER TABLE `target_gizi_konsultasi` ADD FOREIGN KEY (`id_kriteria`) REFERENCES `kriteria` (`id`);

ALTER TABLE `ambang_kondisi` ADD FOREIGN KEY (`id_penyakit`) REFERENCES `penyakit` (`id`);

ALTER TABLE `ambang_kondisi` ADD FOREIGN KEY (`id_parameter_biokimia`) REFERENCES `parameter_biokimia` (`id`);

ALTER TABLE `batas_pantangan` ADD FOREIGN KEY (`id_penyakit`) REFERENCES `penyakit` (`id`);

ALTER TABLE `batas_pantangan` ADD FOREIGN KEY (`id_zat_gizi`) REFERENCES `zat_gizi` (`id`);

ALTER TABLE `menu_waktu_makan` ADD FOREIGN KEY (`id_menu`) REFERENCES `menu` (`id`);

ALTER TABLE `menu_waktu_makan` ADD FOREIGN KEY (`id_waktu_makan`) REFERENCES `waktu_makan` (`id`);

ALTER TABLE `konsultasi_alergen` ADD FOREIGN KEY (`id_konsultasi`) REFERENCES `konsultasi` (`id`);

ALTER TABLE `konsultasi_alergen` ADD FOREIGN KEY (`id_alergen`) REFERENCES `alergen` (`id`);

ALTER TABLE `menu_alergen` ADD FOREIGN KEY (`id_menu`) REFERENCES `menu` (`id`);

ALTER TABLE `menu_alergen` ADD FOREIGN KEY (`id_alergen`) REFERENCES `alergen` (`id`);

ALTER TABLE `jadwal` ADD FOREIGN KEY (`id_konsultasi`) REFERENCES `konsultasi` (`id`);

ALTER TABLE `detail_jadwal` ADD FOREIGN KEY (`id_jadwal`) REFERENCES `jadwal` (`id`);

ALTER TABLE `jadwal` ADD FOREIGN KEY (`id_penyetuju`) REFERENCES `pengguna` (`id`);

ALTER TABLE `detail_jadwal` ADD FOREIGN KEY (`id_menu`, `id_waktu_makan`) REFERENCES `menu_waktu_makan` (`id_menu`, `id_waktu_makan`);
