# Dokumentasi Arsitektur Sistem SuaraKampus

## 1. Gambaran Umum

SuaraKampus menggunakan pendekatan **Microservices Architecture**, yaitu arsitektur yang membagi aplikasi menjadi beberapa layanan dengan tanggung jawab berbeda.

Setiap layanan dapat dikembangkan dan dijalankan secara terpisah. Komunikasi permintaan aplikasi dilakukan melalui API Gateway, sedangkan pertukaran event perubahan status pengaduan dilakukan menggunakan Redis Streams.

## 2. Arsitektur Sistem

SuaraKampus menggunakan arsitektur microservices. Frontend mengirim permintaan melalui API Gateway. Gateway meneruskan permintaan ke layanan yang sesuai. Complaint Service dan Resolution Service memiliki tanggung jawab serta database masing-masing.

```mermaid
flowchart TD
    U["Mahasiswa / Petugas"] --> FE["Frontend React"]
    FE --> GW["API Gateway (Node.js + Express)"]
    GW --> CS["Complaint Service (Laravel + PHP)"]
    GW --> RS["Resolution Service (Python + Flask)"]
    CS --> MYSQL[("MySQL 8.4")]
    RS --> MONGO[("MongoDB 8")]
    CS --> REDIS[("Redis Streams")]
    REDIS --> CON["Resolution Consumer (Python)"]
    CON --> MONGO
```

## 3. Komponen dan Tanggung Jawab

### 3.1 Frontend

**Teknologi:** React, Vite, dan Nginx.

Frontend merupakan antarmuka yang digunakan mahasiswa dan petugas untuk berinteraksi dengan sistem.

Fungsi utama:

- Menampilkan halaman login dan registrasi.
- Menampilkan dashboard mahasiswa dan petugas.
- Mengirim pengaduan.
- Menampilkan detail dan riwayat pengaduan.
- Menyediakan pilihan pengiriman pengaduan secara anonim.
- Menyediakan fitur pembaruan status dan pencatatan tindak lanjut bagi petugas.

### 3.2 API Gateway

**Teknologi:** Node.js dan Express.

API Gateway menjadi pintu masuk permintaan dari frontend menuju layanan backend.

Tanggung jawab:

- Menerima permintaan API dari frontend.
- Memeriksa token autentikasi.
- Memeriksa hak akses berdasarkan role pengguna.
- Meneruskan permintaan ke Complaint Service atau Resolution Service.
- Mengembalikan respons layanan kepada frontend.

### 3.3 Complaint Service

**Teknologi:** Laravel dan PHP.

Complaint Service bertanggung jawab terhadap pengelolaan data pengaduan mahasiswa.

Fungsi:

- Registrasi dan autentikasi pengguna.
- Membuat pengaduan.
- Menampilkan daftar dan detail pengaduan.
- Memperbarui status pengaduan.
- Menyimpan riwayat perubahan status.
- Menerbitkan event perubahan status ke Redis Streams.
- Mengelola pengaduan anonim dengan menyembunyikan identitas pelapor dari petugas.

Data utama pengaduan disimpan pada MySQL.

### 3.4 Resolution Service

**Teknologi:** Python dan Flask.

Resolution Service bertanggung jawab terhadap pencatatan tindak lanjut pengaduan.

Fungsi:

- Menerima catatan tindak lanjut dari petugas.
- Memeriksa hak akses pengguna.
- Memastikan mahasiswa hanya dapat melihat tindak lanjut pengaduannya sendiri.
- Menyimpan data tindak lanjut ke MongoDB.

Pembuatan catatan tindak lanjut dibatasi untuk pengguna dengan role petugas.

### 3.5 Redis Streams

Redis Streams digunakan sebagai media komunikasi asynchronous antar layanan.

Ketika status pengaduan berubah, Complaint Service menerbitkan event ke stream:

suarakampus:complaint-events

Event tersebut berisi informasi perubahan status, seperti:

- ID pengaduan.
- Status sebelumnya.
- Status terbaru.
- ID dan nama petugas.
- Tanggapan petugas.
- Identitas event.

Dengan mekanisme ini, proses pengiriman event tidak harus menunggu Resolution Consumer menyelesaikan pemrosesan.

### 3.6 Resolution Consumer

Resolution Consumer merupakan proses terpisah yang membaca event dari Redis Streams.

Tanggung jawab:

- Membaca event perubahan status.
- Memproses informasi event.
- Menyimpan event yang telah diproses ke MongoDB.
- Mengakui pemrosesan event melalui mekanisme Redis Streams Consumer Group.

### 3.7 Database

Sistem menggunakan dua jenis database dengan tanggung jawab berbeda.

| Database | Digunakan oleh | Data |

|---|---|---|

| MySQL | Complaint Service | Pengguna, pengaduan, dan riwayat perubahan status |

| MongoDB | Resolution Service dan Resolution Consumer | Catatan tindak lanjut dan event perubahan status |

## 4. Alur Komunikasi Sistem

### 4.1 Alur Autentikasi

1. Pengguna membuka frontend.
2. Pengguna mengisi email dan password.
3. Frontend mengirim permintaan login ke API Gateway.
4. API Gateway meneruskan permintaan ke Complaint Service.
5. Complaint Service memverifikasi kredensial pengguna.
6. Sistem menghasilkan access token JWT.
7. Token dikembalikan melalui API Gateway kepada frontend.
8. Frontend menggunakan token untuk permintaan API yang membutuhkan autentikasi.

### 4.2 Alur Pengiriman Pengaduan

1. Mahasiswa mengisi formulir pengaduan.
2. Mahasiswa menentukan apakah pengaduan akan dikirim secara anonim.
3. Frontend mengirim data pengaduan beserta nilai `is_anonymous` ke API Gateway.
4. API Gateway memeriksa autentikasi dan role mahasiswa.
5. Permintaan diteruskan ke Complaint Service.
6. Complaint Service memvalidasi data pengaduan.
7. Data pengaduan beserta identitas mahasiswa dan status anonim disimpan ke MySQL.
8. Riwayat awal pengaduan dicatat.
9. Jika pengaduan ditandai anonim, identitas mahasiswa disembunyikan dari informasi pengaduan yang diterima petugas.
10. Respons dikirim kembali ke frontend.

Identitas mahasiswa pada pengaduan anonim tetap disimpan secara internal agar sistem dapat memeriksa kepemilikan pengaduan. Fitur anonim hanya menyembunyikan identitas pelapor dari petugas, bukan menghapus identitas dari database.

### 4.3 Alur Perubahan Status dan Event

```mermaid
sequenceDiagram

   actor Staff as Petugas
   participant FE as Frontend
   participant GW as API Gateway
   participant CS as Complaint Service
   participant DB as MySQL
   participant R as Redis Streams
   participant C as Resolution Consumer
   participant M as MongoDB

   Staff->>FE: Memperbarui status pengaduan
   FE->>GW: Mengirim permintaan perubahan status
   GW->>GW: Memeriksa token dan role
   GW->>CS: Meneruskan permintaan
   CS->>DB: Memperbarui status dan riwayat
   CS->>R: Menerbitkan event perubahan status
   CS-->>GW: Mengirim respons
   GW-->>FE: Mengembalikan hasil perubahan

   C->>R: Membaca event

   R-->>C: Mengirim data event

   C->>M: Menyimpan event

   C->>R: Mengakui event yang diproses

```



### 4.4 Alur Pencatatan Tindak Lanjut



1. Petugas membuka detail pengaduan.

2. Petugas mengisi catatan tindak lanjut.

3. Frontend mengirim permintaan ke API Gateway.

4. API Gateway memeriksa token dan role petugas.

5. Permintaan diteruskan ke Resolution Service.

6. Resolution Service menyimpan catatan tindak lanjut ke MongoDB.

7. Hasil penyimpanan dikembalikan kepada frontend melalui API Gateway.



## 5. Keamanan Sistem

Beberapa mekanisme keamanan yang diterapkan:

- **JWT Authentication:** Memastikan permintaan berasal dari pengguna yang telah login.

- **Role-Based Access Control:** Membatasi fitur berdasarkan role mahasiswa dan petugas.

- **Ownership Validation:** Mahasiswa hanya dapat mengakses pengaduan dan tindak lanjut miliknya.

- **Anonymous Complaint:** Menyembunyikan identitas mahasiswa dari petugas pada pengaduan yang ditandai anonim. Identitas tetap disimpan secara internal untuk validasi kepemilikan pengaduan.

- **Input Validation:** Memeriksa kelengkapan dan format data sebelum diproses.

- **Status Transition Validation:** Membatasi perubahan status sesuai alur pengaduan.

- **Environment Variables:** Menyimpan konfigurasi sensitif di file environment yang tidak disertakan dalam repository.



## 6. Infrastruktur dan Port

Seluruh layanan dijalankan menggunakan Docker Compose.

| Komponen | Port Host |

|---|---:|

| Frontend | 5173 |

| API Gateway | 8080 |

| Complaint Service | 8001 |

| Resolution Service | 5000 |

| MySQL | 3307 |

| MongoDB | 27018 |

| Redis | 6379 |

| Resolution Consumer | Tidak membuka port host |

## 7. Ketahanan Layanan

API Gateway menerapkan beberapa mekanisme untuk menangani kegagalan komunikasi dengan layanan backend.

### 7.1 Timeout

API Gateway membatasi waktu tunggu permintaan ke layanan backend selama 5 detik untuk setiap percobaan. Jika layanan tidak memberikan respons dalam batas waktu tersebut, permintaan dihentikan dan kegagalan ditangani oleh Gateway.

### 7.2 Retry

API Gateway menerapkan retry untuk permintaan GET dan HEAD yang mengalami kegagalan tertentu.

Konfigurasi retry:
- Maksimal 2 kali pengulangan setelah percobaan pertama.
- Total maksimal 3 percobaan.
- Jeda percobaan menggunakan backoff 300 ms dan 600 ms.

Permintaan selain GET dan HEAD tidak diulang untuk menghindari risiko operasi yang sama dijalankan berkali-kali.

### 7.3 Circuit Breaker

Circuit Breaker digunakan untuk menghentikan sementara permintaan ke layanan yang terus mengalami kegagalan.

Konfigurasi:
- Failure threshold: 3 kegagalan.
- Reset timeout: 15 detik.
- Status circuit: CLOSED, OPEN, dan HALF_OPEN.

Ketika circuit berada pada status OPEN, permintaan ke layanan terkait ditolak sementara. Setelah waktu reset berakhir, circuit dapat masuk ke HALF_OPEN untuk menguji apakah layanan sudah pulih.

### 7.4 Pengujian Kegagalan Layanan

Pengujian dilakukan dengan menghentikan sementara Complaint Service. API Gateway mengembalikan HTTP 503 ketika layanan tidak dapat diakses.

Setelah layanan dijalankan kembali dan mekanisme pemulihan berjalan, permintaan dapat dilayani kembali dan circuit breaker kembali ke status CLOSED.

Pengujian timeout dan retry juga dilakukan dengan menghentikan sementara layanan sehingga permintaan mengalami timeout sebelum Gateway mengembalikan kegagalan.

Mekanisme ini membantu meningkatkan ketahanan komunikasi antar layanan, tetapi tidak menggantikan kebutuhan high availability.

## 8. Logging dan Request Tracing
API Gateway menerapkan structured logging menggunakan format JSON untuk mencatat aktivitas dan kegagalan permintaan API.

Informasi yang dicatat meliputi:

- `request_id`: Identitas unik permintaan untuk membantu penelusuran.
- `method`: Metode HTTP yang digunakan.
- `path`: Endpoint yang diakses.
- `status`: Status HTTP respons.
- `duration_ms`: Durasi pemrosesan permintaan dalam milidetik.

Request ID digunakan untuk membantu menghubungkan aktivitas permintaan dan memudahkan proses debugging ketika terjadi kegagalan layanan.

## 9. Kesimpulan

SuaraKampus menerapkan arsitektur microservices dengan pemisahan tanggung jawab antara layanan pengaduan dan layanan tindak lanjut.

API Gateway mengelola akses menuju layanan backend, MySQL menyimpan data utama pengaduan, MongoDB menyimpan data tindak lanjut dan event, sedangkan Redis Streams mendukung komunikasi asynchronous.

Dengan pembagian tersebut, setiap layanan memiliki tanggung jawab yang lebih terstruktur dan dapat dikembangkan secara terpisah.
