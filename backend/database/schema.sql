CREATE TABLE IF NOT EXISTS classifications (
  kode VARCHAR(30) PRIMARY KEY,
  nama VARCHAR(150) NOT NULL,
  uraian TEXT NOT NULL DEFAULT '',
  bisa_diajukan BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id BIGSERIAL PRIMARY KEY,
  nomor_pengajuan VARCHAR(40) NOT NULL UNIQUE,
  nama VARCHAR(150) NOT NULL,
  nik VARCHAR(30) NOT NULL,
  no_hp VARCHAR(30) NOT NULL DEFAULT '',
  jenis_surat VARCHAR(150) NOT NULL,
  kode_klasifikasi VARCHAR(30) REFERENCES classifications(kode) ON UPDATE CASCADE ON DELETE SET NULL,
  keperluan TEXT NOT NULL,
  file_name TEXT NOT NULL DEFAULT '',
  file_data TEXT NOT NULL DEFAULT '',
  status VARCHAR(40) NOT NULL DEFAULT 'Menunggu Verifikasi' CHECK (status IN ('Menunggu Verifikasi','Diproses','Selesai','Ditolak')),
  alasan_penolakan TEXT NOT NULL DEFAULT '',
  tanggal_pengajuan TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tanggal_verifikasi TIMESTAMPTZ,
  tanggal_selesai TIMESTAMPTZ,
  tanggal_ditolak TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incoming_letters (
  id BIGSERIAL PRIMARY KEY,
  nomor VARCHAR(100) NOT NULL UNIQUE,
  tanggal DATE NOT NULL,
  tanggal_diterima DATE NOT NULL,
  pihak VARCHAR(200) NOT NULL,
  kode_klasifikasi VARCHAR(30) REFERENCES classifications(kode) ON UPDATE CASCADE ON DELETE SET NULL,
  kategori VARCHAR(150) NOT NULL DEFAULT '',
  perihal TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Diterima',
  keterangan TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_data TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outgoing_letters (
  id BIGSERIAL PRIMARY KEY,
  kode_resi_pengajuan VARCHAR(40) UNIQUE REFERENCES applications(nomor_pengajuan) ON UPDATE CASCADE ON DELETE RESTRICT,
  nomor VARCHAR(100) NOT NULL UNIQUE,
  tanggal DATE NOT NULL,
  pihak VARCHAR(200) NOT NULL,
  perihal TEXT NOT NULL,
  kode_klasifikasi VARCHAR(30) REFERENCES classifications(kode) ON UPDATE CASCADE ON DELETE SET NULL,
  kategori VARCHAR(150) NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_data TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS letter_numbers (
  id BIGSERIAL PRIMARY KEY,
  nomor VARCHAR(100) NOT NULL UNIQUE,
  kode_resi_pengajuan VARCHAR(40),
  tanggal_digunakan TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS archives (
  id BIGSERIAL PRIMARY KEY,
  surat_masuk_id BIGINT REFERENCES incoming_letters(id) ON DELETE SET NULL,
  surat_keluar_id BIGINT REFERENCES outgoing_letters(id) ON DELETE SET NULL,
  kode_resi_pengajuan VARCHAR(40),
  nomor VARCHAR(100) NOT NULL,
  tanggal DATE NOT NULL,
  tanggal_arsip TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  pihak VARCHAR(200) NOT NULL,
  perihal TEXT NOT NULL,
  kode_klasifikasi VARCHAR(30),
  kategori VARCHAR(150) NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_data TEXT NOT NULL DEFAULT '',
  sumber VARCHAR(20) NOT NULL CHECK (sumber IN ('Masuk','Keluar')),
  jenis VARCHAR(50) NOT NULL,
  versi INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS employees (
  id BIGSERIAL PRIMARY KEY,
  nama VARCHAR(150) NOT NULL,
  nipnik VARCHAR(50) NOT NULL DEFAULT '',
  jabatan VARCHAR(120) NOT NULL,
  hp VARCHAR(30) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS other_people (
  id BIGSERIAL PRIMARY KEY,
  nama VARCHAR(150) NOT NULL,
  keterangan TEXT NOT NULL,
  hp VARCHAR(30) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  id BIGSERIAL PRIMARY KEY,
  employee_id BIGINT UNIQUE REFERENCES employees(id) ON DELETE SET NULL,
  other_person_id BIGINT UNIQUE REFERENCES other_people(id) ON DELETE SET NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('Admin','Pegawai')),
  status VARCHAR(20) NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif','Nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((employee_id IS NOT NULL)::int + (other_person_id IS NOT NULL)::int = 1)
);

CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_nik ON applications(nik);
CREATE INDEX IF NOT EXISTS idx_archives_date ON archives(tanggal_arsip DESC);

INSERT INTO classifications (kode, nama, uraian, bisa_diajukan) VALUES
('001','Permohonan','Surat yang berisi permintaan atau pengajuan dari warga.',TRUE),
('002','Undangan','Surat yang berisi undangan untuk menghadiri kegiatan.',FALSE),
('003','Pemberitahuan','Surat yang berisi informasi atau pemberitahuan resmi.',FALSE),
('004','Keterangan','Surat yang digunakan untuk memberikan keterangan tertentu.',TRUE)
ON CONFLICT (kode) DO NOTHING;
