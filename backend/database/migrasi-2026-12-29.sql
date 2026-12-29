-- ================================================================
-- Migrasi database DSS_PROJECT (29 Desember 2026)
-- Dokumen pendukung dari Portal Warga disimpan di tabel pengajuan.
-- Jalankan SEKALI di Neon SQL Editor, SEBELUM upload kode baru ke GitHub.
-- Aman untuk data yang sudah ada: tidak ada data yang dihapus.
-- ================================================================

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS file_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS file_data TEXT NOT NULL DEFAULT '';

-- Cek hasil: dua kolom baru (file_name dan file_data) harus muncul.
SELECT column_name FROM information_schema.columns
WHERE table_name = 'applications' AND column_name IN ('file_name', 'file_data');
