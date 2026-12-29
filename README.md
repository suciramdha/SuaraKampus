\# SuaraKampus



Sistem Informasi Pengelolaan Pengaduan Mahasiswa berbasis \*\*Microservices Architecture\*\*.



SuaraKampus merupakan aplikasi yang digunakan mahasiswa untuk mengirim dan memantau pengaduan, serta membantu petugas akademik mengelola dan menindaklanjuti pengaduan.



\## Fitur Sistem



\### Mahasiswa

\- Registrasi dan login.

\- Membuat pengaduan.

\- Melihat daftar pengaduan milik sendiri.

\- Melihat detail dan riwayat perubahan status pengaduan.

\- Melihat tanggapan atau tindak lanjut petugas.



\### Petugas

\- Login sebagai petugas.

\- Melihat daftar pengaduan mahasiswa.

\- Melihat detail pengaduan.

\- Memperbarui status pengaduan.

\- Menambahkan catatan tindak lanjut.



\## Arsitektur Sistem



SuaraKampus menggunakan pendekatan microservices. Setiap layanan memiliki tanggung jawab masing-masing dan diakses melalui API Gateway.



mermaid

flowchart TD

&#x20;   A\[Mahasiswa / Petugas] --> B\[Frontend React]

&#x20;   B --> C\[API Gateway - Express]

&#x20;   C --> D\[Complaint Service - Laravel]

&#x20;   C --> E\[Resolution Service - Flask]

&#x20;   D --> F\[(MySQL)]

&#x20;   E --> G\[(MongoDB)]

&#x20;   D --> H\[Redis Streams]

&#x20;   H --> I\[Resolution Consumer]

&#x20;   I --> G





\### Komponen layanan



| Komponen | Teknologi | Fungsi |

|---|---|---|

| Frontend | React, Vite, Nginx | Antarmuka pengguna |

| API Gateway | Node.js, Express | Pintu masuk API dan autentikasi |

| Complaint Service | Laravel, PHP | Pengelolaan pengaduan |

| Resolution Service | Python, Flask | Pengelolaan tindak lanjut |

| Complaint Database | MySQL 8.4 | Penyimpanan data pengaduan |

| Resolution Database | MongoDB 8 | Penyimpanan data tindak lanjut dan event |

| Message Broker | Redis Streams | Pengiriman event antar layanan |

| Resolution Consumer | Python | Pemrosesan event secara asynchronous |

| Containerization | Docker Compose | Menjalankan seluruh layanan |



\## Struktur Direktori



text

SuaraKampus/

├── complaint-service/

│   ├── app/

│   ├── database/

│   ├── routes/

│   ├── Dockerfile

│   └── .env.example

├── frontend/

│   ├── src/

│   ├── Dockerfile

│   └── nginx.conf

├── gateway/

│   ├── Dockerfile

│   └── index.js

├── resolution-service/

│   ├── server.py

│   ├── consumer.py

│   ├── requirements.txt

│   └── Dockerfile

├── docs/

├── docker-compose.yml

├── .env.example

└── README.md





\## Persyaratan



Pastikan perangkat sudah memiliki:

\- Docker Desktop

\- Git

\- Browser modern



\## Instalasi dan Menjalankan Aplikasi



\### 1. Clone repository



bash

git clone https://github.com/suciramdha/SuaraKampus.git

cd SuaraKampus



\### 2. Siapkan environment



Salin file contoh environment:





Copy-Item .env.example .env

Copy-Item .\\complaint-service\\.env.example .\\complaint-service\\.env





Atur nilai berikut pada file `.env` di root project:

\- `MYSQL\_ROOT\_PASSWORD`

\- `JWT\_SECRET`



Gunakan nilai rahasia yang kuat. JWT secret harus sama untuk layanan yang memverifikasi token.



\### 3. Buat Laravel APP\_KEY



Build image Complaint Service terlebih dahulu:





docker compose build complaint-service





Jalankan perintah untuk menghasilkan application key:





docker compose run --rm --no-deps complaint-service php artisan key:generate --show





Salin key yang ditampilkan ke variabel `APP\_KEY` di `complaint-service/.env`.



\### 4. Jalankan seluruh layanan

docker compose up --build -d





\### 5. Jalankan migrasi database





docker compose exec complaint-service php artisan migrate --force





\### 6. Periksa status container





docker compose ps



\## Alamat Aplikasi



| Layanan | Alamat |

|---|---|

| Frontend | http://localhost:5173 |

| API Gateway | http://localhost:8080 |

| Complaint Service | http://localhost:8001 |

| Resolution Service | http://localhost:5000 |

| MySQL | localhost:3307 |

| MongoDB | localhost:27018 |

| Redis | localhost:6379 |



\## API Utama



Seluruh endpoint berikut diakses melalui API Gateway.



| Method | Endpoint | Akses |

|---|---|---|

| POST | `/api/auth/register` | Publik |

| POST | `/api/auth/login` | Publik |

| GET | `/api/complaints` | Pengguna login |

| GET | `/api/complaints/:id` | Pemilik pengaduan / petugas |

| POST | `/api/complaints` | Mahasiswa |

| PUT | `/api/complaints/:id/status` | Petugas |

| POST | `/api/resolutions` | Petugas |

| GET | `/api/resolutions/:complaint\_id` | Pengguna login dengan pemeriksaan kepemilikan |



\## Alur Pengaduan dan Event



1\. Mahasiswa mengirim pengaduan melalui frontend.

2\. API Gateway meneruskan permintaan ke Complaint Service.

3\. Complaint Service menyimpan data pengaduan ke MySQL.

4\. Petugas memperbarui status pengaduan.

5\. Complaint Service mencatat riwayat perubahan dan menerbitkan event ke Redis Streams.

6\. Resolution Consumer membaca event dari Redis Streams.

7\. Consumer menyimpan event perubahan status ke MongoDB.

8\. Mahasiswa dapat melihat status dan riwayat pengaduan melalui frontend.



Pemrosesan event dilakukan secara asynchronous sehingga proses pengelolaan pengaduan tidak harus menunggu consumer selesai memproses event.



\## Pengujian



Pengujian manual yang telah dilakukan mencakup:



\- Autentikasi pengguna dan pembatasan akses berdasarkan role.

\- Mahasiswa hanya dapat melihat pengaduan miliknya.

\- Penolakan akses mahasiswa terhadap pengaduan milik pengguna lain.

\- Validasi input pengaduan.

\- Pembatasan pembuatan tindak lanjut hanya untuk petugas.

\- Validasi perubahan status pengaduan.

\- Penyimpanan riwayat perubahan status.

\- Pengiriman event melalui Redis Streams.

\- Pemrosesan event dan penyimpanan ke MongoDB.

\- Pengujian ketika Resolution Service dihentikan dan dijalankan kembali.



Pengujian tersebut merupakan pengujian manual pada lingkungan pengembangan, bukan hasil pengujian otomatis.



\## Perintah Docker



Melihat status container:





docker compose ps





Melihat log seluruh layanan:





docker compose logs -f





Melihat log layanan tertentu:



powershell

docker compose logs -f gateway

docker compose logs -f complaint-service

docker compose logs -f resolution-service

docker compose logs -f resolution-consumer





Menghentikan layanan:

powershell

docker compose down





Catatan: jangan menggunakan `docker compose down -v` jika data database masih ingin dipertahankan karena opsi tersebut menghapus volume yang digunakan oleh database.



\## Repository



GitHub: https://github.com/suciramdha/SuaraKampus
