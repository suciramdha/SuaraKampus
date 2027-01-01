# Dokumentasi API SuaraKampus

## 1. Informasi Umum

SuaraKampus menggunakan REST API dengan format pertukaran data JSON.

- Base URL: `http://localhost:8080`
- Content-Type: `application/json`
- Autentikasi: JSON Web Token (JWT)
- Format token: Bearer Token
- Masa berlaku token: 3600 detik (1 jam)

Endpoint yang membutuhkan autentikasi harus menyertakan header:

```http
Authorization: Bearer <access_token>
```

## 2. Autentikasi

### 2.1 Registrasi Mahasiswa

- Method: `POST`
- Endpoint: `/api/auth/register`
- Akses: Publik

Request body:

```json
{
  "name": "Mahasiswa Uji",
  "email": "mahasiswa@example.com",
  "password": "password123"
}
```

Role pengguna baru otomatis menjadi `mahasiswa`.

### 2.2 Login

- Method: `POST`
- Endpoint: `/api/auth/login`
- Akses: Publik

Request body:

```json
{
  "email": "mahasiswa@example.com",
  "password": "password123"
}
```

Response sukses (contoh):

```json
{
  "message": "Login berhasil.",
  "token_type": "Bearer",
  "access_token": "<JWT_TOKEN>",
  "expires_in": 3600,
  "user": {
    "id": 1,
    "name": "Mahasiswa Uji",
    "email": "mahasiswa@example.com",
    "role": "mahasiswa"
  }
}
```

## 3. Pengelolaan Pengaduan

### 3.1 Membuat Pengaduan

- Method: `POST`
- Endpoint: `/api/complaints`
- Akses: Mahasiswa

**Request body pengaduan biasa:**

```json
{
  "title": "Proyektor ruang kelas rusak",
  "description": "Proyektor di ruang kelas tidak dapat digunakan.",
  "category": "Fasilitas",
  "is_anonymous": false
}
```

**Request body pengaduan anonim:**

```json
{
  "title": "Kondisi fasilitas kampus",
  "description": "Saya ingin melaporkan kondisi fasilitas kampus.",
  "category": "Fasilitas",
  "is_anonymous": true
}
```

**Keterangan parameter:**

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| title | String | Ya | Judul pengaduan |
| description | String | Ya | Isi pengaduan |
| category | String | Ya | Kategori pengaduan |
| is_anonymous | Boolean | Tidak | Menentukan apakah identitas pelapor disembunyikan dari petugas. Nilai default `false`. |

Status awal pengaduan adalah `diajukan`.

Pada pengaduan anonim, identitas mahasiswa tetap disimpan secara internal untuk kebutuhan autentikasi dan kepemilikan pengaduan, tetapi tidak ditampilkan kepada petugas melalui informasi pengaduan.

### 3.2 Melihat Daftar Pengaduan

- Method: `GET`
- Endpoint: `/api/complaints`
- Akses: Mahasiswa dan staff

Mahasiswa hanya dapat melihat pengaduan miliknya, sedangkan staff dapat melihat seluruh pengaduan.

### 3.3 Melihat Detail Pengaduan

- Method: `GET`
- Endpoint: `/api/complaints/{id}`
- Akses: Mahasiswa dan staff

Endpoint mengembalikan detail pengaduan beserta riwayat perubahan status. Mahasiswa hanya dapat melihat pengaduan miliknya.

### 3.4 Mengubah Status Pengaduan

- Method: `PUT`
- Endpoint: `/api/complaints/{id}/status`
- Akses: Staff

Request body untuk memproses pengaduan:

```json
{
  "status": "diproses",
  "response": "Pengaduan sedang diperiksa."
}
```

Request body untuk menyelesaikan pengaduan:

```json
{
  "status": "selesai",
  "response": "Pengaduan telah ditindaklanjuti."
}
```

Alur status yang diperbolehkan:

`diajukan` → `diproses` → `selesai`

Perubahan status yang melompati tahapan atau kembali ke status sebelumnya akan ditolak.

Setiap perubahan status dicatat dalam riwayat, termasuk waktu, staff, dan tanggapan.

## 4. Layanan Resolusi

### 4.1 Menambahkan Catatan Tindak Lanjut

- Method: `POST`
- Endpoint: `/api/resolutions`
- Akses: Staff

Request body:

```json
{
  "complaint_id": 1,
  "description": "Pengaduan telah diperiksa dan ditindaklanjuti."
}
```

Catatan tindak lanjut disimpan pada MongoDB bersama identitas staff dan waktu pencatatan.

### 4.2 Melihat Catatan Tindak Lanjut

- Method: `GET`
- Endpoint: `/api/resolutions/{complaint_id}`
- Akses: Pengguna yang sudah login

Mahasiswa hanya dapat melihat catatan tindak lanjut untuk pengaduan miliknya. Staff dapat melihat catatan tindak lanjut pengaduan.

## 5. Endpoint Monitoring dan Pengujian

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/` | Memeriksa gateway aktif |
| GET | `/health` | Memeriksa kesehatan gateway |
| GET | `/health/circuits` | Melihat status Circuit Breaker |
| GET | `/profile` | Melihat profil pengguna login |
| GET | `/staff/dashboard` | Data dashboard staff |
| POST | `/test` | Endpoint pengujian |

Endpoint `/profile` membutuhkan JWT. Endpoint `/staff/dashboard` membutuhkan JWT dengan role staff. Endpoint `/test` digunakan untuk kebutuhan pengujian.

## 6. Hak Akses Pengguna

| Fitur | Mahasiswa | Staff |
|---|---|---|
| Registrasi | Ya | Tidak melalui registrasi publik |
| Login | Ya | Ya |
| Membuat pengaduan | Ya | Tidak |
| Melihat daftar pengaduan | Milik sendiri | Semua |
| Melihat detail pengaduan | Milik sendiri | Semua |
| Mengubah status pengaduan | Tidak | Ya |
| Menambahkan catatan tindak lanjut | Tidak | Ya |
| Melihat catatan tindak lanjut | Milik sendiri | Semua |

## 7. Kode Status HTTP

| Kode | Keterangan |
|---|---|
| 200 | Request berhasil |
| 201 | Data berhasil dibuat |
| 401 | Belum terautentikasi atau token tidak valid |
| 403 | Tidak memiliki hak akses |
| 404 | Data atau endpoint tidak ditemukan |
| 422 | Data tidak valid atau perubahan status ditolak |
| 503 | Layanan tujuan tidak tersedia |

Dokumentasi ini menjelaskan endpoint yang disediakan API Gateway dan layanan yang diakses melalui gateway.
