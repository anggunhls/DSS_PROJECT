-- ================================================================
-- Migrasi database DSS_PROJECT (21 Desember 2026)
-- Jalankan SEKALI di Neon SQL Editor, SEBELUM upload kode baru ke GitHub.
-- Aman untuk data yang sudah ada: tidak ada data yang dihapus.
-- ================================================================

-- 1. Pilihan "Bisa diajukan warga" pada jenis/klasifikasi surat.
--    Semua jenis surat yang sudah ada otomatis bernilai "Ya".
ALTER TABLE classifications
  ADD COLUMN IF NOT EXISTS bisa_diajukan BOOLEAN NOT NULL DEFAULT TRUE;

--    Undangan dan Pemberitahuan adalah surat dari/untuk desa,
--    bukan surat yang diminta warga, jadi tidak tampil di Portal Warga.
--    (Bisa diubah lagi kapan saja lewat menu Klasifikasi Surat.)
UPDATE classifications SET bisa_diajukan = FALSE WHERE kode IN ('002', '003');

-- 2. Surat keluar boleh tanpa nomor resi pengajuan
--    (untuk surat desa sendiri, misalnya undangan rapat atau laporan ke kecamatan).
ALTER TABLE outgoing_letters
  ALTER COLUMN kode_resi_pengajuan DROP NOT NULL;

-- Cek hasil: kolom bisa_diajukan harus muncul.
SELECT kode, nama, bisa_diajukan FROM classifications ORDER BY kode;
