# Hasil Pengujian Sistem SuaraKampus

## 1. Tujuan Pengujian

Pengujian dilakukan untuk memastikan fitur utama, autentikasi, hak akses pengguna, komunikasi antarservice, pemrosesan event asinkron, mekanisme resilience, serta pencatatan aktivitas berjalan sesuai rancangan sistem.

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
| 1 | Complaint Service aktif | Permintaan berhasil |
| 2 | Complaint Service dihentikan sementara | Permintaan menghasilkan HTTP 503 |
| 3 | Kegagalan terjadi secara berulang | Circuit Breaker berubah menjadi OPEN |
| 4 | Complaint Service dijalankan kembali | Permintaan kembali berhasil |
| 5 | Pemeriksaan status setelah pemulihan | Circuit Breaker kembali CLOSED dengan failures 0 |

**Kesimpulan:** Circuit Breaker berhasil menangani kegagalan komunikasi dengan service tujuan. Setelah Complaint Service pulih, permintaan kembali berhasil dan Circuit Breaker kembali ke kondisi CLOSED.

## 4. Pengujian Komunikasi Asinkron

Complaint Service mengirim event perubahan status pengaduan melalui Redis Streams. Selanjutnya, Resolution Consumer membaca event tersebut dan menyimpan data event ke MongoDB.

Jenis event yang digunakan:

`complaint.status_changed`

Pengujian komunikasi asinkron mencakup mekanisme berikut:

- Pengiriman event perubahan status dari Complaint Service.
- Penyimpanan event ke Redis Streams.
- Pembacaan event oleh Resolution Consumer.
- Penyimpanan data event ke MongoDB.
- Idempotency menggunakan event ID untuk mencegah pemrosesan event yang sama secara berulang.
- Penanganan kegagalan pemrosesan dan mekanisme retry.
- Dead Letter Queue (DLQ) untuk menangani event yang gagal diproses setelah batas percobaan tercapai.
- Pemulihan pesan yang belum selesai diproses menggunakan mekanisme XAUTOCLAIM.

### Bukti Pengujian Pemrosesan Event

Pengujian dilakukan melalui halaman petugas dengan mengubah status pengaduan nomor 9 dari `diproses` menjadi `selesai`.

Setelah perubahan status berhasil dilakukan, Complaint Service menerbitkan event perubahan status ke Redis Streams. Resolution Consumer kemudian menerima dan memproses event tersebut.

Hasil log aktual dari container Resolution Consumer:

```json
{
  "timestamp": "2027-01-02T04:32:53.704006+00:00",
  "level": "INFO",
  "service": "resolution-consumer",
  "message": "Event berhasil diproses.",
  "event_id": "0fc79cca-e8db-4349-a97a-a5e7110aa04d",
  "request_id": "9d7a0f2c-db6d-4d53-86f4-ed6f5c3d5bd4",
  "entry_id": "1798864373688-0",
  "event_type": "complaint.status_changed"
}
```

Hasil pengujian menunjukkan bahwa event perubahan status berhasil diterima dan diproses oleh Resolution Consumer. Informasi event_id, request_id, entry_id, dan event_type tercatat dalam format JSON untuk membantu penelusuran aktivitas sistem.

**Kesimpulan:** Komunikasi asinkron berhasil diuji melalui alur perubahan status pengaduan dari Complaint Service, pengiriman event ke Redis Streams, pemrosesan oleh Resolution Consumer, dan penyimpanan event ke MongoDB.

## 5. Pengujian Resilience

API Gateway menerapkan beberapa mekanisme resilience untuk meningkatkan ketahanan komunikasi antarservice.

| Mekanisme | Implementasi | Keterangan |
|---|---|---|
| Timeout | API Gateway | Membatasi waktu tunggu permintaan ke service tujuan |
| Retry | API Gateway | Mengulang permintaan GET/HEAD yang gagal sesuai konfigurasi |
| Circuit Breaker | API Gateway | Membuka circuit setelah terjadi kegagalan berulang |

Konfigurasi resilience pada API Gateway:

| Parameter | Nilai |
|---|---|
| Timeout | 5 detik |
| Maksimal Retry | 2 kali |
| Total percobaan | Maksimal 3 kali |
| Jeda Retry pertama | 300 ms |
| Jeda Retry kedua | 600 ms |
| Failure Threshold | 3 kegagalan |
| Reset Timeout Circuit Breaker | 15 detik |

Timeout dan Retry diuji melalui permintaan GET ketika Complaint Service tidak merespons. Hasil pengujian menunjukkan Gateway memberikan HTTP 503 ketika permintaan gagal setelah mekanisme tersebut dijalankan.

Circuit Breaker diuji melalui simulasi gangguan service. Setelah kegagalan berulang, circuit berubah menjadi OPEN. Setelah service pulih, circuit kembali ke kondisi CLOSED.

**Kesimpulan:** API Gateway telah menerapkan Timeout, Retry, dan Circuit Breaker sebagai mekanisme resilience dalam komunikasi antarservice.

## 6. Pengujian Kegagalan Service

Pengujian dilakukan dengan menghentikan sementara Complaint Service untuk mensimulasikan gangguan pada salah satu komponen sistem.

Hasil pengujian:

1. Complaint Service dihentikan sementara.
2. API Gateway menerima permintaan dari pengguna.
3. Permintaan ke Complaint Service mengalami kegagalan.
4. API Gateway memberikan respons HTTP 503.
5. Circuit Breaker berubah menjadi OPEN setelah kegagalan berulang.
6. Complaint Service dijalankan kembali.
7. Permintaan berikutnya berhasil diproses.
8. Status Circuit Breaker kembali CLOSED dan jumlah kegagalan tercatat 0.

**Kesimpulan:** API Gateway dapat menangani gangguan pada Complaint Service dan kembali meneruskan permintaan setelah service tersedia kembali.

## 7. Pengujian Structured Logging

Structured Logging diterapkan pada komponen backend untuk menghasilkan catatan aktivitas dalam format JSON sehingga aktivitas sistem dan kegagalan dapat ditelusuri.

Komponen yang menggunakan structured logging:

| No | Komponen | Informasi Log |
|---|---|---|
| 1 | API Gateway | Timestamp, level, service, message, request_id, method, path, status_code, dan duration_ms |
| 2 | Complaint Service | Informasi aktivitas penerbitan event dan request_id |
| 3 | Resolution Service | Informasi request HTTP, request_id, status_code, method, path, dan duration_ms |
| 4 | Resolution Consumer | Informasi aktivitas consumer, event_id, request_id, entry_id, dan event_type jika tersedia |

### Hasil Verifikasi

**API Gateway**

Log request berhasil dicatat dalam format JSON, termasuk informasi request_id dan status HTTP.

**Complaint Service**

Pencatatan aktivitas penerbitan event telah menggunakan informasi `request_id` untuk membantu penelusuran event dari Complaint Service.

**Resolution Service**

Log request HTTP dicatat dalam format JSON dengan informasi request ID, method, path, status HTTP, dan durasi request. Informasi aktivitas penyimpanan serta pengambilan resolusi juga dicatat.

**Resolution Consumer**

Consumer mencatat aktivitas startup, penerimaan, dan pemrosesan event menggunakan format JSON. Hasil pengujian pemrosesan event menunjukkan informasi `event_id`, `request_id`, `entry_id`, dan `event_type` berhasil dicatat.

**Kesimpulan:** Structured Logging diterapkan pada API Gateway, Complaint Service, Resolution Service, dan Resolution Consumer untuk membantu pemantauan aktivitas serta penelusuran kesalahan sistem.

## 8. Kesimpulan Pengujian

Berdasarkan skenario pengujian yang telah dilakukan, SuaraKampus telah diuji pada aspek fungsional, autentikasi, hak akses, komunikasi antarservice, pemrosesan event asinkron, dan ketahanan sistem.

Pengujian mencakup:

- Autentikasi menggunakan JSON Web Token (JWT).
- Pembatasan hak akses mahasiswa dan petugas.
- Pengelolaan pengaduan dan riwayat perubahan status.
- Komunikasi REST melalui API Gateway.
- Komunikasi asinkron menggunakan Redis Streams.
- Pemrosesan event oleh Resolution Consumer.
- Penyimpanan data menggunakan MySQL dan MongoDB.
- Penerapan Timeout, Retry, dan Circuit Breaker.
- Structured Logging pada komponen backend.
- Simulasi kegagalan service dan pemulihan komunikasi.

Hasil pengujian menunjukkan bahwa mekanisme utama tersebut telah berjalan sesuai skenario yang diuji. Pengujian ini menjadi dasar evaluasi kesiapan sistem SuaraKampus sebelum pengumpulan UAS.