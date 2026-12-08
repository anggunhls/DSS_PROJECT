# Backend PostgreSQL — Sistem Administrasi Desa

Backend menggunakan Express (CommonJS) dan PostgreSQL melalui `pg`, dengan pola konfigurasi yang sama seperti proyek OpenJob.

## 1. Install dependency

```bash
npm install
npm install pg bcrypt
npm install --save-dev nodemon
```

## 2. Buat database PostgreSQL

```sql
CREATE DATABASE desa_sangatta_selatan;
```

## 3. Konfigurasi environment

Salin `.env.example` menjadi `.env`, lalu sesuaikan `PGUSER`, `PGPASSWORD`, dan `PGDATABASE`. Jangan unggah `.env` ke GitHub.

## 4. Buat tabel

Jalankan file `backend/database/schema.sql` pada database `desa_sangatta_selatan` melalui pgAdmin Query Tool atau `psql`.

## 5. Jalankan server

```bash
npm run dev
```

## Endpoint

- `POST /api/pengajuan`, `GET /api/pengajuan`
- `GET /api/pengajuan/lacak/:nomor?nik=...`
- `GET /api/pengajuan/admin/:nomor`, `PATCH /api/pengajuan/admin/:nomor/status`
- `GET /api/arsip`
- CRUD `/api/klasifikasi`
- CRUD `/api/surat-masuk`
- CRUD `/api/surat-keluar`, `GET /api/nomor-surat`
- CRUD `/api/people/employees` dan `/api/people/others`
- `GET/POST /api/accounts`, `PUT /api/accounts/:id`, `PATCH /api/accounts/:id/password`
- `POST /api/login`

Catatan: backend ini adalah fondasi migrasi database. `frontend/script3.js` masih perlu disambungkan ke endpoint baru untuk surat masuk, pegawai, pengguna, dan akun; jangan hapus data `localStorage` sebelum integrasi frontend selesai. File surat saat ini disimpan sebagai string `file_data` (misalnya data URL), sehingga untuk file berukuran besar sebaiknya nanti dipindah ke penyimpanan file terpisah.
