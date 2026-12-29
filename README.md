# BimbelTrack REST API + Swagger (`0263_BimbelTrack_PWS`)

Backend REST API untuk **BimbelTrack: Sistem Informasi Penjadwalan & Manajemen Sesi Bimbingan Belajar Siswa**, dibangun menggunakan **Node.js**, **Express.js**, **Sequelize ORM**, **PostgreSQL (Supabase)**, **JWT (Access Token & Refresh Token)**, dan **Swagger / OpenAPI 3.0.3**.

- **Nama:** Andhika Ryan Stito
- **NIM:** 20240140263
- **Mata Kuliah:** Pengembangan Web Service (PWS) — Final Project 2026
- **Link Deployment Vercel:** https://0263-bimbel-track-pws.vercel.app
- **Link Swagger UI Online:** https://0263-bimbel-track-pws.vercel.app/api-docs
- **Link OpenAPI JSON:** https://0263-bimbel-track-pws.vercel.app/openapi.json
- **Link ERD (Google Docs):** https://docs.google.com/document/d/1Fr8JtBstBfyarFLKC6o6pjVuk_pHK4xo-RvhsWFAPeY/edit?usp=sharing
- **Link Use Case Diagram (Google Docs):** https://docs.google.com/document/d/1Fr8JtBstBfyarFLKC6o6pjVuk_pHK4xo-RvhsWFAPeY/edit?usp=sharing

## Tentang Project (BimbelTrack)

**BimbelTrack** adalah sistem manajemen penjadwalan dan evaluasi bimbingan belajar privat satu lawan satu (**1-on-1**, satu Siswa dan satu Tentor per sesi). Sistem ini dibuat untuk mengatasi masalah penjadwalan manual yang rawan bentrok serta merapikan pencatatan kehadiran dan nilai latihan siswa.

Backend REST API ini melayani **2 peran pengguna** dengan pembatasan akses berbasis JWT (RBAC):
- **Siswa:** mencari program bimbel & profil Tentor, memesan jadwal sesi 1-on-1 (dengan pencegahan bentrok otomatis), mengubah (*reschedule*) atau membatalkan jadwal sebelum mulai, melihat/mencari riwayat evaluasi (baca-saja), dan mengambil data laporan perkembangan belajar.
- **Tentor:** melengkapi profil & panduan jadwal ketersediaan mengajar, mengelola katalog program bimbel miliknya, menyetujui/menolak/membatalkan pengajuan jadwal, mencatat & memperbarui presensi serta nilai latihan setelah sesi selesai, dan mengambil data rekap mengajar.

Data laporan dari endpoint `GET /api/laporan` berbentuk JSON terstruktur yang nantinya dapat dirender menjadi berkas PDF pada aplikasi client Android (**PAM**).

### Diagram Sistem

#### Entity Relationship Diagram (ERD)
![ERD BimbelTrack](docs/images/erd-bimbeltrack.png)

#### Use Case Diagram
![Use Case Diagram BimbelTrack](docs/images/use-case-bimbeltrack.jpg)

---

## Menjalankan di lokal

1. Clone repository dan buka folder `0263_BimbelTrack_PWS` di VS Code:
   ```bash
   git clone https://github.com/Andhikaryanstito/0263_BimbelTrack_PWS.git
   cd 0263_BimbelTrack_PWS
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi PostgreSQL (lokal `DB_*` atau Supabase `POSTGRES_URL`) dan secret JWT Anda. Pastikan database lokal (misal `bimbeltrack_db`) sudah dibuat terlebih dahulu jika memakai PostgreSQL lokal.
4. Jalankan server lokal:
   ```bash
   npm start
   ```
   atau mode development dengan hot-reload:
   ```bash
   npm run dev
   ```
5. Buka dokumentasi **Swagger UI** di http://localhost:3000/api-docs. Spesifikasi JSON OpenAPI tersedia di http://localhost:3000/openapi.json.
6. Jalankan pengujian otomatis (smoke test & unit test aturan bisnis):
   ```bash
   npm test
   ```

---

## Pengujian melalui Swagger UI

Buka `/api-docs` (lokal: `http://localhost:3000/api-docs` atau online: https://0263-bimbel-track-pws.vercel.app/api-docs), lalu ikuti urutan pengujian berikut:

### 1. Register & Login sebagai Tentor
1. Buka **`POST /auth/register`**, klik **Try it out**, lalu daftarkan akun **Tentor**:
   ```json
   {
     "nama_lengkap": "Budi Santoso",
     "email": "tentor@bimbeltrack.id",
     "password": "Password123!",
     "role": "tentor"
   }
   ```
2. Buka **`POST /auth/login`**, login memakai email & password Tentor di atas, lalu salin nilai `data.access_token`.
3. Klik tombol **Authorize** di kanan atas Swagger UI, masukkan `access_token` saja (tanpa awalan `Bearer `), klik **Authorize**, lalu **Close**.

### 2. Lengkapi Profil Tentor & Tambah Program Bimbel
4. Buka **`PUT /tentor/profil`**, isi gelar, keahlian mapel, jadwal ketersediaan, dan kontak telepon, lalu klik **Execute**.
5. Buka **`POST /programs`**, tambahkan program bimbel baru (kolom `tentor_id` otomatis diisi server dari profil Tentor pada JWT). Catat `data.id` program.
6. Uji **`GET /programs/me`** dan **`PUT /programs/{id}`** untuk melihat serta memperbarui program milik Tentor.

### 3. Register & Login sebagai Siswa, Cari Program, dan Pesan Jadwal
7. Buka **`POST /auth/register`**, daftarkan akun **Siswa** (`"role": "siswa"`, email `"siswa@bimbeltrack.id"`).
8. Login lewat **`POST /auth/login`** memakai akun Siswa, lalu ganti token pada tombol **Authorize** dengan `access_token` Siswa.
9. Uji **`GET /programs?q=Matematika`** untuk mencari program beserta profil Tentor.
10. Buka **`POST /jadwal`**, pesan sesi di tanggal & jam masa depan (WIB):
    ```json
    {
      "program_id": 1,
      "tanggal": "2027-01-15",
      "jam_mulai": "16:00",
      "jam_selesai": "17:30",
      "metode_belajar": "Online"
    }
    ```
11. Coba kirim ulang jam yang beririsan untuk memverifikasi validasi anti-bentrok (`409 Conflict`), atau uji **`PUT /jadwal/{id}`** (*reschedule*) dan **`PUT /jadwal/{id}/batal`** (*cancel*).

### 4. Konfirmasi Jadwal, Catat Evaluasi, Laporan, Refresh Token, dan Logout
12. Ganti token pada **Authorize** kembali ke `access_token` **Tentor**.
13. Uji **`GET /jadwal?q=NamaSiswa`** untuk mencari jadwal berdasarkan nama Siswa, lalu buka **`PUT /jadwal/{id}/status`** dengan `{"status_sesi": "Terjadwal"}` untuk menyetujui pengajuan.
14. Untuk sesi `Terjadwal` yang jam selesainya telah lewat (WIB), uji **`POST /evaluasi`** untuk mencatat presensi & nilai (status sesi otomatis berubah menjadi `Selesai` dalam 1 transaksi), lalu uji **`PUT /evaluasi/{id}`** dan **`GET /evaluasi?q=...`**.
15. Uji **`GET /laporan`** untuk melihat ringkasan & data laporan (Siswa/Tentor) siap ekspor PDF.
16. Uji **`POST /auth/refresh`** memakai `refresh_token` dari login untuk mendapatkan `access_token` baru, lalu uji **`POST /auth/logout`** untuk menonaktifkan `refresh_token` di database.

---

## Deployment Vercel

1. Buat project PostgreSQL cloud di **Supabase** dan salin connection string (Session/Transaction Pooler) ke environment variable `POSTGRES_URL`.
2. Push repository **`0263_BimbelTrack_PWS`** ke GitHub, lalu impor ke **Vercel**.
3. Atur Environment Variables pada dashboard Vercel:
   - `NODE_ENV=production`
   - `POSTGRES_URL=<connection_string_supabase>`
   - `JWT_SECRET=<secret_access_token>`
   - `JWT_EXPIRES=15m`
   - `JWT_REFRESH_SECRET=<secret_refresh_token>`
   - `JWT_REFRESH_EXPIRES=7d`
4. Deploy project dengan preset **Express** di Vercel. Express app diekspor melalui `module.exports = app` pada `index.js` sehingga Vercel meneruskan seluruh path (`/api-docs`, `/openapi.json`, dan `/api/*`) secara otomatis.
5. Verifikasi online di https://0263-bimbel-track-pws.vercel.app/api-docs dan https://0263-bimbel-track-pws.vercel.app/openapi.json. Aset Swagger UI 5.36.0 dimuat melalui jsDelivr CDN sehingga stabil di lingkungan serverless Vercel tanpa dependensi npm tambahan.

---

## Requirement

### Arsitektur & Teknologi
- **Backend:** Node.js + Express.js (`index.js`, `routes/`, `controller/`, `services/`, `middleware/`)
- **Database & ORM:** PostgreSQL (lokal & Supabase cloud) + Sequelize ORM (`models/`, `config/`, `database/schema.sql`)
- **Keamanan:** `bcrypt` password hashing, JWT Access Token (`15m`), JWT Refresh Token (hash SHA-256 disimpan pada `users.refresh_token`, dikosongkan saat logout), middleware autentikasi (`authMiddleware.js`), dan otorisasi peran (`roleMiddleware.js`: `siswa`, `tentor`)
- **Dokumentasi:** `docs/openapi.json` (OpenAPI 3.0.3, 21 operasi lengkap dengan schema, contoh request/response, status code, dan `bearerAuth`) & `docs/swagger.js` (`/api-docs`, `/openapi.json`)

### Entitas Basis Data (5 Tabel Berelasi)
1. **`users`**: akun `siswa` dan `tentor`, `email` unik, `password_hash`, `refresh_token` (hash), `CHECK (role IN ('siswa', 'tentor'))`
2. **`profil_tentor`**: relasi `1 : 0..1` ke `users` (`ON DELETE RESTRICT`), menyimpan gelar, keahlian mapel, panduan jadwal ketersediaan, dan kontak telepon
3. **`program_bimbel`**: relasi `1 : 0..N` dari `profil_tentor` (`ON DELETE RESTRICT`), `CHECK (jumlah_sesi > 0)` dan `CHECK (biaya >= 0)`
4. **`jadwal_sesi`**: relasi `0..N` ke `program_bimbel` dan `users` (`siswa_id`, `ON DELETE RESTRICT`), `CHECK (jam_selesai > jam_mulai)`, `metode_belajar` (`Tatap Muka`/`Online`), dan `status_sesi` (`Menunggu`/`Terjadwal`/`Ditolak`/`Dibatalkan`/`Selesai`)
5. **`catatan_evaluasi`**: relasi `1 : 0..1` ke `jadwal_sesi` (`ON DELETE RESTRICT`), `CHECK` aturan nilai `0–100` saat `Hadir` dan wajib `NULL` saat `Izin`/`Alpa`

### Daftar Fitur CRUDS (Selaras SRS BimbelTrack REQ-1 s.d. REQ-23)
1. **Autentikasi & Otorisasi Peran (`/api/auth`):** Register, Login, Refresh Token, Logout, RBAC Siswa/Tentor.
2. **Profil & Ketersediaan Tentor (`/api/tentor/profil`):** Read & Upsert profil sebagai prasyarat pembuatan program.
3. **Katalog Program Bimbel (`/api/programs`):** Create, Read katalog & `/me`, Update (tanpa ubah `tentor_id`), Delete (`ON DELETE RESTRICT` jika sudah memiliki jadwal), dan Search (`?q=`).
4. **Penjadwalan Sesi 1-on-1 (`/api/jadwal`):** Create dengan transaksi PostgreSQL + penguncian baris Siswa & Tentor (`FOR UPDATE`) untuk cegah jadwal bentrok, Read + flag `is_kedaluwarsa`, Search nama Siswa (`?q=`), Reschedule, Konfirmasi (`Terjadwal`/`Ditolak`), dan Pembatalan (`Dibatalkan` tanpa hapus baris).
5. **Presensi & Evaluasi Belajar (`/api/evaluasi`):** Create transaksional (otomatis ubah status sesi menjadi `Selesai`), Read, Update, dan Search (`?q=`).
6. **Data Laporan PDF (`/api/laporan`):** Rekap perkembangan belajar Siswa & rekapitulasi mengajar Tentor sesuai peran dan kepemilikan data.

---

## Progress Pengembangan

Proyek dikembangkan secara bertahap melalui commit terstruktur di GitHub (25+ commit) mencakup:
1. Inisialisasi proyek, konfigurasi environment, Sequelize, dan dual-mode database (lokal & Supabase).
2. Pemodelan 5 entitas Sequelize, relasi `ON DELETE RESTRICT`, dan constraint `CHECK` PostgreSQL.
3. Utilitas zona waktu WIB, response envelope, global error handling, JWT auth, dan RBAC middleware.
4. Implementasi fitur Auth (Register, Login, Refresh, Logout), Profil Tentor, Program Bimbel CRUDS, Jadwal Sesi (transaksi & anti-bentrok), Presensi & Evaluasi, dan Laporan.
5. Integrasi Express app, konfigurasi Vercel serverless, spesifikasi OpenAPI 3.0.3, Swagger UI CDN, automated tests, dan dokumentasi `README.md`.

---

## Batas pengujian

Automated test (`npm test`) terdiri dari:
- `tests/swagger.test.js`: memeriksa HTTP 200 untuk `/`, `/api-docs`, dan `/openapi.json` tanpa memicu koneksi database, memastikan seluruh 21 operasi Express cocok 100% dengan `docs/openapi.json`, memverifikasi semua `$ref` schema, proteksi JWT (401), pemisahan peran RBAC (403), validasi payload auth (400), serta handler 404.
- `tests/businessRules.test.js`: menguji utilitas waktu WIB, validasi slot jadwal, deteksi overlap waktu, status aktif bentrok & `is_kedaluwarsa`, validasi program bimbel, serta aturan kehadiran & nilai latihan (REQ-19).

File `.env` dan folder `node_modules` tidak disertakan di repository GitHub untuk menjaga keamanan kredensial.
