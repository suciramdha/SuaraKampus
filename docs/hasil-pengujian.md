# Hasil Pengujian Sistem SuaraKampus

## 1. Tujuan Pengujian

Pengujian dilakukan untuk memastikan fitur utama, autentikasi, hak akses pengguna, komunikasi antarservice, pemrosesan event asinkron, mekanisme ketahanan sistem, serta pencatatan aktivitas berjalan sesuai rancangan.

Pengujian juga dilakukan untuk memastikan sistem dapat menangani gangguan pada salah satu service dan kembali beroperasi setelah service tersebut pulih.

## 2. Hasil Pengujian Fungsional dan Hak Akses

Pengujian fungsional dilakukan untuk memastikan fitur mahasiswa dan staff berjalan sesuai hak akses masing-masing.

| No | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|
| 1 | Login sebagai mahasiswa | Login berhasil dan memperoleh JWT | Login berhasil | Berhasil |
| 2 | Mahasiswa melihat daftar pengaduan | Hanya pengaduan miliknya yang ditampilkan | Daftar pengaduan berhasil diambil | Berhasil |
| 3 | Mahasiswa melihat resolusi pengaduan miliknya | Catatan tindak lanjut dapat dilihat | Dua catatan resolusi pengaduan nomor 1 berhasil diambil | Berhasil |
| 4 | Mahasiswa membuat catatan resolusi | Akses ditolak karena fitur khusus staff | HTTP 403 Forbidden | Berhasil |
| 5 | Staff membuat catatan resolusi | Catatan berhasil disimpan | Catatan tersimpan dan dapat dibaca kembali | Berhasil |
| 6 | Staff memperbarui status pengaduan | Status dan riwayat perubahan tersimpan | Perubahan status dan riwayat berhasil diuji | Berhasil |
| 7 | Mahasiswa membuat pengaduan anonim | Pengaduan tersimpan dan identitas disembunyikan dari petugas | Pengaduan anonim berhasil dibuat dan ditampilkan sebagai Anonim pada dashboard serta detail petugas | Berhasil |
| 8 | Mahasiswa membuat pengaduan non-anonim | Nama mahasiswa ditampilkan kepada petugas | Pengaduan berhasil dibuat dan nama Mahasiswa Uji ditampilkan pada detail petugas | Berhasil |

**Kesimpulan:** Fitur autentikasi, pembatasan hak akses, pengelolaan pengaduan, catatan tindak lanjut, serta pengaduan anonim dan non-anonim berhasil diuji sesuai hasil yang diharapkan.

## 3. Pengujian Circuit Breaker

Pengujian dilakukan dengan menghentikan sementara Complaint Service menggunakan Docker Pause, kemudian mengirim permintaan melalui API Gateway.

| No | Skenario | Hasil Pengujian |
|---|---|---|
| 1 | Complaint Service aktif | Permintaan pengaduan berhasil |
| 2 | Complaint Service dihentikan sementara | Permintaan menghasilkan HTTP 503 |
| 3 | Kegagalan terjadi secara berulang | Circuit Breaker berubah menjadi OPEN |
| 4 | Complaint Service dijalankan kembali | Permintaan kembali berhasil |
| 5 | Pemeriksaan status setelah pemulihan | Circuit Breaker kembali CLOSED dengan failures 0 |

**Kesimpulan:** Circuit Breaker berhasil menangani kegagalan komunikasi dengan service tujuan. Setelah Complaint Service pulih, permintaan kembali berhasil dan Circuit Breaker kembali ke kondisi CLOSED.

## 4. Pengujian Komunikasi Asinkron

Complaint Service mengirim event perubahan status pengaduan melalui Redis Streams. Selanjutnya, Resolution Consumer membaca event tersebut dan menyimpan data event ke MongoDB.

Pengujian komunikasi asinkron mencakup mekanisme berikut:

- Pemrosesan event melalui Redis Streams.
- Penyimpanan event ke MongoDB.
- Idempotency untuk mencegah pemrosesan event yang sama secara berulang.
- Retry ketika pemrosesan event mengalami kegagalan.
- Dead-Letter Queue (DLQ) untuk menangani event yang gagal diproses.
- Pemulihan pesan yang belum selesai diproses menggunakan mekanisme XAUTOCLAIM.

**Kesimpulan:** Komunikasi asinkron digunakan untuk memisahkan pengiriman event perubahan status dari proses penyimpanan dan pemrosesan event oleh consumer.

## 5. Pengujian Resilience

API Gateway menerapkan beberapa mekanisme resilience untuk meningkatkan ketahanan komunikasi antarservice.

| Mekanisme | Implementasi | Keterangan |
|---|---|---|
| Timeout | API Gateway | Membatasi waktu tunggu permintaan ke service tujuan |
| Retry | API Gateway | Mengulang permintaan GET/HEAD yang gagal sesuai konfigurasi |
| Circuit Breaker | API Gateway | Membuka circuit setelah terjadi kegagalan berulang |

Konfigurasi resilience pada API Gateway:

- Timeout: 5 detik.
- Maksimal Retry: 2 kali.
- Total percobaan: maksimal 3 kali.
- Jeda Retry: 300 ms dan 600 ms.
- Failure Threshold: 3 kegagalan.
- Reset Timeout Circuit Breaker: 15 detik.

Timeout dan Retry diuji melalui permintaan GET ketika Complaint Service tidak merespons. Hasil pengujian menunjukkan Gateway memberikan HTTP 503 ketika permintaan gagal setelah mekanisme tersebut dijalankan.

Circuit Breaker juga diuji melalui simulasi gangguan service dan berhasil kembali ke kondisi CLOSED setelah service pulih.

## 6. Pengujian Kegagalan Service

Pengujian dilakukan dengan menghentikan sementara Complaint Service untuk mensimulasikan gangguan pada salah satu komponen sistem.

Hasil pengujian:

1. Complaint Service dihentikan sementara.
2. API Gateway menerima permintaan dari pengguna.
3. Permintaan ke Complaint Service mengalami kegagalan.
4. API Gateway memberikan respons HTTP 503.
5. Complaint Service dijalankan kembali.
6. Permintaan berikutnya berhasil diproses.

Setelah service pulih, status Circuit Breaker kembali CLOSED dan jumlah kegagalan tercatat 0.

**Kesimpulan:** API Gateway dapat menangani gangguan pada Complaint Service dan kembali meneruskan permintaan setelah service tersedia kembali.

## 7. Kesimpulan Pengujian

Berdasarkan pengujian yang telah dilakukan, fitur utama SuaraKampus berhasil diuji, meliputi:

- Autentikasi pengguna menggunakan JSON Web Token (JWT).
- Pembatasan hak akses mahasiswa dan staff.
- Pengelolaan dan pemantauan pengaduan mahasiswa.
- Pengiriman pengaduan anonim dan non-anonim.
- Pengelolaan status serta riwayat perubahan pengaduan.
- Penyimpanan catatan tindak lanjut menggunakan MongoDB.
- Komunikasi asinkron menggunakan Redis Streams.
- Mekanisme pemrosesan event melalui consumer.
- Penerapan Timeout, Retry, dan Circuit Breaker pada API Gateway.
- Pencatatan aktivitas menggunakan Structured Logging.
- Simulasi kegagalan service dan pemulihan komunikasi.

Pengujian Timeout dan Retry telah dilakukan dan hasilnya dicatat pada bagian 9. Pemeriksaan akhir seluruh komponen tetap diperlukan sebelum sistem dinyatakan siap dikumpulkan.

## 8. Pengujian Structured Logging

Pengujian dilakukan dengan mengirim request ke API Gateway dan memeriksa log container menggunakan Docker Compose.

Hasil pemeriksaan menunjukkan bahwa log berhasil dicatat dalam format JSON dengan informasi:

- `timestamp`
- `level`
- `service`
- `message`
- `request_id`
- `method`
- `path`
- `status_code`
- `duration_ms`

Contoh hasil pengujian:

| Aktivitas | Status HTTP | Level Log |
|---|---:|---|
| Pemeriksaan kesehatan Gateway | 200 | INFO |
| Login mahasiswa | 200 | INFO |
| Mahasiswa melihat pengaduan | 200 | INFO |
| Mahasiswa mencoba membuat resolusi | 403 | WARN dan INFO |
| Mahasiswa melihat resolusi | 200 | INFO |
| Complaint Service mengalami gangguan | 503 | ERROR dan INFO |

Setiap request memiliki `request_id` untuk membantu penelusuran aktivitas dan kegagalan. Header `X-Request-Id` juga dikirimkan pada response.

**Kesimpulan:** Structured Logging API Gateway berhasil diuji melalui log container Docker. Aktivitas normal, penolakan akses, dan kegagalan komunikasi service dapat dicatat dalam format JSON.

## 9. Pengujian Timeout dan Retry

**Tujuan:** Menguji mekanisme Timeout dan Retry ketika Complaint Service tidak merespons.

### Skenario Pengujian

1. Complaint Service dibuat tidak merespons sementara menggunakan Docker Pause.
2. Mahasiswa mengirim request GET `/api/complaints` melalui API Gateway.
3. Gateway menjalankan mekanisme Timeout dan Retry sesuai konfigurasi.
4. Complaint Service diaktifkan kembali menggunakan Docker Unpause.
5. Request GET diuji kembali setelah service pulih.

### Konfigurasi

| Parameter | Nilai |
|---|---|
| Timeout | 5 detik |
| Maksimal Retry | 2 kali |
| Total percobaan maksimal | 3 kali |
| Jeda Retry pertama | 300 ms |
| Jeda Retry kedua | 600 ms |

### Hasil Pengujian

| Pengujian | Hasil |
|---|---|
| Request saat service tidak merespons | HTTP 503 |
| Durasi request | 15.952,27 ms |
| Pesan error | `The operation was aborted due to timeout` |
| Request setelah service pulih | HTTP 200 |
| Circuit Breaker setelah pemulihan | CLOSED |
| Jumlah kegagalan setelah pulih | 0 |

### Kesimpulan

Pengujian Timeout dan Retry berhasil dilakukan pada request GET. Ketika Complaint Service tidak merespons, API Gateway memberikan HTTP 503 setelah mekanisme Timeout dan Retry dijalankan. Setelah Complaint Service diaktifkan kembali, request berhasil diteruskan dengan HTTP 200 dan Circuit Breaker kembali ke kondisi CLOSED.
