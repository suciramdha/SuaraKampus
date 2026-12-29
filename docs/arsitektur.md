\# Dokumentasi Arsitektur Sistem SuaraKampus



\## 1. Gambaran Umum



SuaraKampus menggunakan pendekatan \*\*Microservices Architecture\*\*, yaitu arsitektur yang membagi aplikasi menjadi beberapa layanan dengan tanggung jawab berbeda.



Setiap layanan dapat dikembangkan dan dijalankan secara terpisah. Komunikasi permintaan aplikasi dilakukan melalui API Gateway, sedangkan pertukaran event perubahan status pengaduan dilakukan menggunakan Redis Streams.



\## 2. Arsitektur Sistem

flowchart TD

&#x20;   U\[Mahasiswa dan Petugas]

&#x20;   FE\[Frontend - React]

&#x20;   GW\[API Gateway - Express]

&#x20;   CS\[Complaint Service - Laravel]

&#x20;   RS\[Resolution Service - Flask]

&#x20;   MYSQL\[(MySQL)]

&#x20;   REDIS\[(Redis Streams)]

&#x20;   CON\[Resolution Consumer - Python]

&#x20;   MONGO\[(MongoDB)]



&#x20;   U --> FE

&#x20;   FE --> GW

&#x20;   GW --> CS

&#x20;   GW --> RS



&#x20;   CS --> MYSQL

&#x20;   CS --> REDIS

&#x20;   REDIS --> CON

&#x20;   CON --> MONGO

&#x20;   RS --> MONGO





\## 3. Komponen dan Tanggung Jawab



\### 3.1 Frontend



\*\*Teknologi:\*\* React, Vite, dan Nginx.



Frontend merupakan antarmuka yang digunakan mahasiswa dan petugas untuk berinteraksi dengan sistem.



Fungsi utama:

\- Menampilkan halaman login dan registrasi.

\- Menampilkan dashboard mahasiswa dan petugas.

\- Mengirim pengaduan.

\- Menampilkan detail dan riwayat pengaduan.

\- Menyediakan fitur pembaruan status dan pencatatan tindak lanjut bagi petugas.



\### 3.2 API Gateway



\*\*Teknologi:\*\* Node.js dan Express.



API Gateway menjadi pintu masuk permintaan dari frontend menuju layanan backend.



Tanggung jawab:

\- Menerima permintaan API dari frontend.

\- Memeriksa token autentikasi.

\- Memeriksa hak akses berdasarkan role pengguna.

\- Meneruskan permintaan ke Complaint Service atau Resolution Service.

\- Mengembalikan respons layanan kepada frontend.



\### 3.3 Complaint Service



\*\*Teknologi:\*\* Laravel dan PHP.



Complaint Service bertanggung jawab terhadap pengelolaan data pengaduan mahasiswa.



Fungsi:

\- Registrasi dan autentikasi pengguna.

\- Membuat pengaduan.

\- Menampilkan daftar dan detail pengaduan.

\- Memperbarui status pengaduan.

\- Menyimpan riwayat perubahan status.

\- Menerbitkan event perubahan status ke Redis Streams.



Data utama pengaduan disimpan pada MySQL.



\### 3.4 Resolution Service



\*\*Teknologi:\*\* Python dan Flask.



Resolution Service bertanggung jawab terhadap pencatatan tindak lanjut pengaduan.



Fungsi:

\- Menerima catatan tindak lanjut dari petugas.

\- Memeriksa hak akses pengguna.

\- Memastikan mahasiswa hanya dapat melihat tindak lanjut pengaduannya sendiri.

\- Menyimpan data tindak lanjut ke MongoDB.



Pembuatan catatan tindak lanjut dibatasi untuk pengguna dengan role petugas.



\### 3.5 Redis Streams



Redis Streams digunakan sebagai media komunikasi asynchronous antar layanan.



Ketika status pengaduan berubah, Complaint Service menerbitkan event ke stream:





suarakampus:complaint-events





Event tersebut berisi informasi perubahan status, seperti:

\- ID pengaduan.

\- Status sebelumnya.

\- Status terbaru.

\- ID dan nama petugas.

\- Tanggapan petugas.

\- Identitas event.



Dengan mekanisme ini, proses pengiriman event tidak harus menunggu Resolution Consumer menyelesaikan pemrosesan.



\### 3.6 Resolution Consumer



Resolution Consumer merupakan proses terpisah yang membaca event dari Redis Streams.



Tanggung jawab:

\- Membaca event perubahan status.

\- Memproses informasi event.

\- Menyimpan event yang telah diproses ke MongoDB.

\- Mengakui pemrosesan event melalui mekanisme Redis Streams Consumer Group.



\### 3.7 Database



Sistem menggunakan dua jenis database dengan tanggung jawab berbeda.



| Database | Digunakan oleh | Data |

|---|---|---|

| MySQL | Complaint Service | Pengguna, pengaduan, dan riwayat perubahan status |

| MongoDB | Resolution Service dan Resolution Consumer | Catatan tindak lanjut dan event perubahan status |



\## 4. Alur Komunikasi Sistem



\### 4.1 Alur Autentikasi



1\. Pengguna membuka frontend.

2\. Pengguna mengisi email dan password.

3\. Frontend mengirim permintaan login ke API Gateway.

4\. API Gateway meneruskan permintaan ke Complaint Service.

5\. Complaint Service memverifikasi kredensial pengguna.

6\. Sistem menghasilkan access token JWT.

7\. Token dikembalikan melalui API Gateway kepada frontend.

8\. Frontend menggunakan token untuk permintaan API yang membutuhkan autentikasi.



\### 4.2 Alur Pengiriman Pengaduan



1\. Mahasiswa mengisi formulir pengaduan.

2\. Frontend mengirim data ke API Gateway.

3\. API Gateway memeriksa autentikasi dan role mahasiswa.

4\. Permintaan diteruskan ke Complaint Service.

5\. Complaint Service memvalidasi data pengaduan.

6\. Data pengaduan disimpan ke MySQL.

7\. Riwayat awal pengaduan dicatat.

8\. Respons dikirim kembali ke frontend.



\### 4.3 Alur Perubahan Status dan Event



```mermaid

sequenceDiagram

&#x20;   actor Staff as Petugas

&#x20;   participant FE as Frontend

&#x20;   participant GW as API Gateway

&#x20;   participant CS as Complaint Service

&#x20;   participant DB as MySQL

&#x20;   participant R as Redis Streams

&#x20;   participant C as Resolution Consumer

&#x20;   participant M as MongoDB



&#x20;   Staff->>FE: Memperbarui status pengaduan

&#x20;   FE->>GW: Mengirim permintaan perubahan status

&#x20;   GW->>GW: Memeriksa token dan role

&#x20;   GW->>CS: Meneruskan permintaan

&#x20;   CS->>DB: Memperbarui status dan riwayat

&#x20;   CS->>R: Menerbitkan event perubahan status

&#x20;   CS-->>GW: Mengirim respons

&#x20;   GW-->>FE: Mengembalikan hasil perubahan



&#x20;   C->>R: Membaca event

&#x20;   R-->>C: Mengirim data event

&#x20;   C->>M: Menyimpan event

&#x20;   C->>R: Mengakui event yang diproses

```



\### 4.4 Alur Pencatatan Tindak Lanjut



1\. Petugas membuka detail pengaduan.

2\. Petugas mengisi catatan tindak lanjut.

3\. Frontend mengirim permintaan ke API Gateway.

4\. API Gateway memeriksa token dan role petugas.

5\. Permintaan diteruskan ke Resolution Service.

6\. Resolution Service menyimpan catatan tindak lanjut ke MongoDB.

7\. Hasil penyimpanan dikembalikan kepada frontend melalui API Gateway.



\## 5. Keamanan Sistem



Beberapa mekanisme keamanan yang diterapkan:



\- \*\*JWT Authentication:\*\* Memastikan permintaan berasal dari pengguna yang telah login.

\- \*\*Role-Based Access Control:\*\* Membatasi fitur berdasarkan role mahasiswa dan petugas.

\- \*\*Ownership Validation:\*\* Mahasiswa hanya dapat mengakses pengaduan dan tindak lanjut miliknya.

\- \*\*Input Validation:\*\* Memeriksa kelengkapan dan format data sebelum diproses.

\- \*\*Status Transition Validation:\*\* Membatasi perubahan status sesuai alur pengaduan.

\- \*\*Environment Variables:\*\* Menyimpan konfigurasi sensitif di file environment yang tidak disertakan dalam repository.



\## 6. Infrastruktur dan Port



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



\## 7. Ketahanan Layanan



Komunikasi melalui API Gateway membantu memisahkan frontend dari implementasi backend.



Dalam pengujian, Resolution Service pernah dihentikan sementara. API Gateway tetap berjalan dan mengembalikan respons HTTP 503 ketika permintaan ke Resolution Service tidak dapat dilayani.



Setelah Resolution Service dijalankan kembali, layanan kembali dapat diakses dan data tindak lanjut yang telah tersimpan tetap tersedia.



Pengujian tersebut menunjukkan penanganan kegagalan layanan dan pemulihan melalui restart manual. Hal ini tidak berarti sistem telah menerapkan pemulihan otomatis atau high availability.



\## 8. Kesimpulan



SuaraKampus menerapkan arsitektur microservices dengan pemisahan tanggung jawab antara layanan pengaduan dan layanan tindak lanjut.



API Gateway mengelola akses menuju layanan backend, MySQL menyimpan data utama pengaduan, MongoDB menyimpan data tindak lanjut dan event, sedangkan Redis Streams mendukung komunikasi asynchronous.



Dengan pembagian tersebut, setiap layanan memiliki tanggung jawab yang lebih terstruktur dan dapat dikembangkan secara terpisah.
