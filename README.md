# SuaraKampus

**Sistem Informasi Pengelolaan Pengaduan Mahasiswa berbasis Microservices Architecture**

SuaraKampus merupakan aplikasi untuk membantu mahasiswa menyampaikan dan memantau pengaduan, serta membantu petugas akademik mengelola dan menindaklanjuti pengaduan.

## Daftar Isi

- [Fitur Sistem](#fitur-sistem)
- [Arsitektur Sistem](#arsitektur-sistem)
- [Teknologi yang Digunakan](#teknologi-yang-digunakan)
- [Struktur Direktori](#struktur-direktori)
- [Dokumentasi](#dokumentasi)
- [Persyaratan](#persyaratan)
- [Instalasi dan Menjalankan Aplikasi](#instalasi-dan-menjalankan-aplikasi)
- [Alamat dan Port Layanan](#alamat-dan-port-layanan)
- [API Utama](#api-utama)
- [Alur Event Asynchronous](#alur-event-asynchronous)
- [Keamanan dan Hak Akses](#keamanan-dan-hak-akses)
- [Resilience](#resilience)
- [Logging dan Request Tracing](#logging-dan-request-tracing)
- [Pengujian](#pengujian)
- [Perintah Docker](#perintah-docker)
- [Repository](#repository)

## Fitur Sistem

### Mahasiswa

- Registrasi dan login.
- Membuat pengaduan.
- Mengirim pengaduan secara anonim tanpa menampilkan identitas kepada petugas.
- Melihat daftar pengaduan milik sendiri.
- Melihat detail pengaduan.
- Memantau status dan riwayat perubahan status.
- Melihat tanggapan atau tindak lanjut petugas.


### Petugas

- Login sebagai petugas.
- Melihat daftar pengaduan mahasiswa.
- Melihat detail pengaduan.
- Melihat pengaduan anonim tanpa mengetahui identitas pelapor.
- Memperbarui status pengaduan.
- Menambahkan catatan tindak lanjut.

### Alur Status Pengaduan

Status pengaduan mengikuti urutan:

`diajukan` â†’ `diproses` â†’ `selesai`

Perubahan status yang melompati tahapan atau kembali ke status sebelumnya ditolak oleh sistem.

## Arsitektur Sistem

SuaraKampus menggunakan arsitektur microservices. Frontend mengirim permintaan ke API Gateway. Gateway meneruskan permintaan ke layanan yang sesuai. Complaint Service dan Resolution Service memiliki tanggung jawab serta database masing-masing.

```mermaid
flowchart TD
    U["Mahasiswa / Petugas"] --> FE["Frontend React"]
    FE --> GW["API Gateway<br/>Node.js + Express"]
    GW --> CS["Complaint Service<br/>Laravel + PHP"]
    GW --> RS["Resolution Service<br/>Python + Flask"]
    CS --> MYSQL[("MySQL 8.4")]
    RS --> MONGO[("MongoDB 8")]
    CS --> REDIS[("Redis Streams")]
    REDIS --> CON["Resolution Consumer<br/>Python"]
    CON --> MONGO
```

### Komponen Layanan

| Komponen | Tanggung Jawab |
|---|---|
| Frontend | Menyediakan antarmuka mahasiswa dan petugas. |
| API Gateway | Menjadi pintu masuk API, memverifikasi JWT, memeriksa role, dan meneruskan permintaan ke service. |
| Complaint Service | Mengelola data pengaduan, status, dan riwayat pengaduan. |
| Resolution Service | Mengelola data tindak lanjut pengaduan. |
| Resolution Consumer | Membaca event dari Redis Streams dan menyimpan data event ke MongoDB. |
| MySQL | Menyimpan data utama pengaduan. |
| MongoDB | Menyimpan data tindak lanjut dan event perubahan status. |
| Redis Streams | Menjadi message broker untuk pengiriman event secara asynchronous. |

## Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Frontend | React, Vite |
| Web server frontend | Nginx |
| API Gateway | Node.js, Express |
| Complaint Service | PHP, Laravel |
| Resolution Service | Python, Flask |
| Database pengaduan | MySQL 8.4 |
| Database tindak lanjut dan event | MongoDB 8 |
| Message broker | Redis 7, Redis Streams |
| Containerization | Docker, Docker Compose |
| Autentikasi | JSON Web Token (JWT) |

## Struktur Direktori

Berikut struktur utama repository. Folder dependency seperti `node_modules`, `vendor`, dan cache tidak ditampilkan.

SuaraKampus/
â”œâ”€â”€ complaint-service/
â”‚   â”œâ”€â”€ app/
â”‚   â”œâ”€â”€ database/
â”‚   â”œâ”€â”€ routes/
â”‚   â”œâ”€â”€ Dockerfile
â”‚   â””â”€â”€ .env.example
â”œâ”€â”€ docs/
â”‚   â”œâ”€â”€ api.md
â”‚   â”œâ”€â”€ arsitektur.md
â”‚   â””â”€â”€ hasil-pengujian.md
â”œâ”€â”€ frontend/
â”‚   â”œâ”€â”€ public/
â”‚   â”œâ”€â”€ src/
â”‚   â”‚   â”œâ”€â”€ assets/
â”‚   â”‚   â”œâ”€â”€ components/
â”‚   â”‚   â”œâ”€â”€ pages/
â”‚   â”‚   â””â”€â”€ services/
â”‚   â”œâ”€â”€ Dockerfile
â”‚   â””â”€â”€ nginx.conf
â”œâ”€â”€ gateway/
â”‚   â”œâ”€â”€ middleware/
â”‚   â”œâ”€â”€ Dockerfile
â”‚   â”œâ”€â”€ index.js
â”‚   â”œâ”€â”€ logger.js
â”‚   â”œâ”€â”€ requestLogger.js
â”‚   â””â”€â”€ resilience.js
â”œâ”€â”€ resolution-service/
â”‚   â”œâ”€â”€ app/
â”‚   â”œâ”€â”€ consumer.py
â”‚   â”œâ”€â”€ server.py
â”‚   â”œâ”€â”€ requirements.txt
â”‚   â””â”€â”€ Dockerfile
â”œâ”€â”€ .env.example
â”œâ”€â”€ docker-compose.yml
â””â”€â”€ README.md


## Dokumentasi

Dokumentasi teknis proyek tersedia pada file berikut:

- [Dokumentasi API](docs/api.md) â€” daftar endpoint, request, response, dan autentikasi.
- [Dokumentasi Arsitektur](docs/arsitektur.md) â€” penjelasan arsitektur dan komunikasi antarservice.
- [Hasil Pengujian](docs/hasil-pengujian.md) â€” skenario dan hasil pengujian sistem.
## Persyaratan

Pastikan perangkat sudah memiliki:

- Docker Desktop dengan Docker Compose.
- Git.
- Browser modern.

## Instalasi dan Menjalankan Aplikasi

### 1. Clone repository

```bash
git clone https://github.com/suciramdha/SuaraKampus.git
cd SuaraKampus
```

### 2. Siapkan environment

Salin file contoh environment:

```powershell
Copy-Item .env.example .env
Copy-Item .\complaint-service\.env.example .\complaint-service\.env
```

Atur nilai konfigurasi pada file `.env` di root project:

```env
MYSQL_ROOT_PASSWORD=isi_password_database
JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter
```

Gunakan secret yang kuat dan jangan mengunggah file `.env` asli ke repository. Nilai `JWT_SECRET` harus konsisten pada service yang memverifikasi token.

Pada `complaint-service/.env`, isi `APP_KEY` menggunakan key yang dibuat pada langkah berikutnya.

**Catatan koneksi database:**
- Jika Laravel dijalankan langsung di komputer, gunakan `DB_HOST=127.0.0.1` dan `DB_PORT=3307`.
- Jika Laravel dijalankan melalui Docker Compose, gunakan `DB_HOST=complaint-db` dan `DB_PORT=3306`. Docker Compose sudah mengatur nilai ini secara otomatis pada container Complaint Service.

Nama database yang digunakan adalah `suara_kampus_complaint`.

### 3. Buat Laravel APP_KEY

Build image Complaint Service:

```bash
docker compose build complaint-service
```

Buat application key:

```bash
docker compose run --rm --no-deps complaint-service php artisan key:generate --show
```

Salin key yang dihasilkan ke variabel `APP_KEY` pada `complaint-service/.env`.

### 4. Jalankan seluruh layanan

```bash
docker compose up --build -d
```

### 5. Jalankan migrasi database

```bash
docker compose exec complaint-service php artisan migrate --force
```

### 6. Periksa status container

```bash
docker compose ps
```

Pastikan container layanan berjalan dan database menunjukkan status sehat apabila healthcheck tersedia.

## Alamat dan Port Layanan

| Layanan | Alamat |
|---|---|
| Frontend | `http://localhost:5173` |
| API Gateway | `http://localhost:8080` |
| Complaint Service | `http://localhost:8001` |
| Resolution Service | `http://localhost:5000` |
| MySQL | `localhost:3307` |
| MongoDB | `localhost:27018` |
| Redis | `localhost:6379` |

Frontend menggunakan API Gateway sebagai pintu masuk API. Akses langsung ke port service backend ditujukan untuk kebutuhan pengembangan atau pemeriksaan service, bukan alur permintaan utama frontend.

## API Utama

Seluruh endpoint aplikasi berikut diakses melalui API Gateway (`http://localhost:8080`).

| Method | Endpoint | Hak Akses |
|---|---|---|
| `POST` | `/api/auth/register` | Publik |
| `POST` | `/api/auth/login` | Publik |
| `GET` | `/api/complaints` | Pengguna yang sudah login |
| `GET` | `/api/complaints/:id` | Pemilik pengaduan atau petugas |
| `POST` | `/api/complaints` | Mahasiswa |
| `PUT` | `/api/complaints/:id/status` | Petugas |
| `POST` | `/api/resolutions` | Petugas |
| `GET` | `/api/resolutions/:complaint_id` | Pengguna login; akses mahasiswa dibatasi berdasarkan kepemilikan pengaduan |

### Catatan API

- Endpoint login menghasilkan token JWT untuk autentikasi permintaan berikutnya.
- Endpoint yang membutuhkan autentikasi harus mengirim token melalui header `Authorization: Bearer <token>`.
- Mahasiswa hanya dapat mengakses pengaduan miliknya.
- Petugas dapat mengelola status dan menambahkan tindak lanjut.
- Pembuatan tindak lanjut dibatasi untuk petugas.
- Perubahan status mengikuti urutan diajukan -> diproses -> selesai.
- Pengaduan anonim tetap menyimpan identitas mahasiswa secara internal, tetapi identitas tersebut tidak ditampilkan kepada petugas.

## Alur Event Asynchronous

Selain komunikasi REST antarservice, SuaraKampus menggunakan Redis Streams untuk mengirim event perubahan status pengaduan.

Alur proses:

1. Petugas memperbarui status pengaduan melalui aplikasi.
2. API Gateway meneruskan permintaan ke Complaint Service.
3. Complaint Service menyimpan perubahan status dan riwayat ke MySQL.
4. Complaint Service menerbitkan event perubahan status ke Redis Streams.
5. Resolution Consumer membaca event dari Redis Streams.
6. Consumer memproses event dan menyimpan catatannya ke MongoDB.
7. Consumer memberikan acknowledgment setelah event berhasil diproses atau dikenali sebagai duplikat.

Pemrosesan event dilakukan secara asynchronous. Dengan demikian, proses permintaan perubahan status tidak perlu menunggu consumer menyelesaikan pemrosesan event.

### Idempotency dan Penanganan Event

Consumer menggunakan `event_id` sebagai identitas unik event. MongoDB memiliki unique index pada `event_id` untuk mencegah event yang sama tersimpan lebih dari satu kali.

Jika event duplikat diterima, consumer mengenali duplikasi tersebut dan melakukan acknowledgment tanpa memasukkan dokumen duplikat.

Consumer juga memiliki mekanisme retry untuk pesan yang gagal diproses dan pemindahan pesan ke Dead Letter Queue (DLQ) setelah batas pengiriman ulang tercapai.

## Keamanan dan Hak Akses

Beberapa mekanisme keamanan yang diterapkan:

- Autentikasi pengguna menggunakan JWT.
- Pemeriksaan role mahasiswa dan petugas pada API Gateway.
- Pemeriksaan kepemilikan pengaduan untuk membatasi akses mahasiswa.
- Mahasiswa tidak diizinkan mengubah status pengaduan atau membuat tindak lanjut petugas.
- Validasi input pada proses pengelolaan pengaduan.
- Secret dan konfigurasi sensitif disimpan melalui environment variable, bukan ditulis sebagai nilai rahasia di repository.

## Resilience

API Gateway menerapkan beberapa mekanisme resilience ketika berkomunikasi dengan service backend melalui `resilientFetch`.

| Pola | Konfigurasi | Perilaku |
|---|---|---|
| Timeout | 5.000 ms | Membatasi waktu tunggu setiap percobaan request. |
| Retry | Maksimal 2 retry | Request `GET` dan `HEAD` dapat dicoba ulang hingga maksimal 3 percobaan. |
| Retry delay | 300 ms lalu 600 ms | Jeda bertambah secara eksponensial antarpercobaan. |
| Circuit breaker | Ambang 3 kegagalan | Circuit berpindah ke kondisi `OPEN` setelah 3 pemanggilan gagal. |
| Reset circuit | 15.000 ms | Setelah waktu reset, circuit masuk ke `HALF_OPEN` untuk menguji service. |
| Half-open | Satu probe | Hanya satu request yang diizinkan sebagai percobaan pemulihan pada satu waktu. |

Retry hanya diterapkan pada metode `GET` dan `HEAD`. Request dengan metode lain tidak diulang otomatis untuk menghindari pengulangan operasi yang dapat menimbulkan efek samping.

Penghitung kegagalan circuit breaker bertambah setelah satu pemanggilan `resilientFetch` gagal, bukan untuk setiap percobaan retry di dalam pemanggilan tersebut.

## Logging dan Request Tracing

API Gateway menggunakan structured logging dengan informasi seperti waktu, level log, nama service, pesan, dan metadata.

Gateway juga membuat `request_id` untuk request yang masuk, mengirimkannya melalui header `X-Request-Id`, dan mencatat informasi request seperti method, path, status HTTP, serta durasi pemrosesan. Identitas request ini membantu penelusuran aktivitas antarservice.

## Pengujian

Pengujian dilakukan secara manual pada lingkungan pengembangan. Berikut ringkasan skenario dan hasil pengujian:

| No. | Skenario | Hasil |
|---:|---|---|
| 1 | Registrasi dan login mahasiswa serta petugas | Berhasil |
| 2 | Pembatasan akses berdasarkan role | Berhasil |
| 3 | Mahasiswa melihat daftar dan detail pengaduan miliknya | Berhasil |
| 4 | Mahasiswa mencoba mengakses pengaduan pengguna lain | Ditolak (`403 Forbidden`) |
| 5 | Request tanpa autentikasi | Ditolak (`401 Unauthorized`) |
| 6 | Validasi input pengaduan | Input tidak valid ditolak |
| 7 | Mahasiswa mencoba membuat tindak lanjut | Ditolak (`403 Forbidden`) |
| 8 | Petugas membuat tindak lanjut | Berhasil |
| 9 | Perubahan status sesuai urutan | Berhasil |
| 10 | Perubahan status yang tidak valid | Ditolak (`422 Unprocessable Entity`) |
| 11 | Penyimpanan riwayat perubahan status | Berhasil |
| 12 | Pengiriman event perubahan status ke Redis Streams | Berhasil |
| 13 | Consumer memproses event dan menyimpan ke MongoDB | Berhasil |
| 14 | Event yang sama dikirim dua kali | Duplikat dikenali dan tidak disimpan sebagai dokumen baru |
| 15 | Penghentian Complaint Service saat request berlangsung | Gateway mengembalikan HTTP `503` |
| 16 | Pemulihan Complaint Service | Request kembali berhasil dengan HTTP `200` |
| 17 | Pengujian Timeout dan Retry pada request GET | Timeout teramati; durasi sekitar 15,95 detik sesuai konfigurasi 3 percobaan |
| 18 | Pengujian Circuit Breaker | Circuit menjadi `OPEN` saat service gagal dan kembali `CLOSED` setelah service pulih |
| 19 | Structured Logging dan Request Tracing | Log mencatat request ID, method, path, status HTTP, dan durasi |
| 20 | Pembatasan akses mahasiswa terhadap tindak lanjut | Mahasiswa dapat membaca tindak lanjut miliknya, tetapi tidak dapat membuat tindak lanjut |
| 21 | Mahasiswa membuat pengaduan anonim | Identitas pelapor disembunyikan dari petugas; pengujian berhasil |
| 22 | Mahasiswa membuat pengaduan non-anonim | Nama mahasiswa ditampilkan kepada petugas; pengujian berhasil |

Timeout menggunakan batas 5 detik per percobaan dan Retry maksimal 2 kali untuk metode GET dan HEAD. Jumlah percobaan pada pengujian timeout disimpulkan dari konfigurasi kode dan durasi respons; log belum mencatat setiap percobaan secara terpisah.

Pengujian ini merupakan pengujian manual, bukan keseluruhan rangkaian automated test. Simulasi penghentian service digunakan untuk memeriksa respons ketika service tidak tersedia dan setelah dipulihkan. Hal ini tidak berarti sistem memiliki high availability atau pemulihan otomatis pada tingkat container.
## Perintah Docker

Melihat status container:

```bash
docker compose ps
```

Melihat log seluruh layanan:

```bash
docker compose logs -f
```

Melihat log service tertentu:

```bash
docker compose logs -f gateway
docker compose logs -f complaint-service
docker compose logs -f resolution-service
docker compose logs -f resolution-consumer
```

Membangun ulang dan menjalankan layanan:

```bash
docker compose up --build -d
```

Menghentikan container dan network project:

```bash
docker compose down
```

> **Catatan:** `docker compose down` menghentikan dan menghapus container serta network project, tetapi volume bernama tidak dihapus secara default. Jangan menggunakan `docker compose down -v` jika data database masih ingin dipertahankan karena opsi `-v` menghapus volume yang terkait.

## Repository

GitHub: [https://github.com/suciramdha/SuaraKampus](https://github.com/suciramdha/SuaraKampus)
