# Hasil Pengujian Sistem SuaraKampus

## 1. Tujuan Pengujian

Pengujian dilakukan untuk memastikan fitur utama, autentikasi, hak akses,
komunikasi antarservice, pemrosesan event, dan mekanisme ketahanan sistem
berjalan sesuai rancangan.

## 2. Hasil Pengujian Fungsional dan Hak Akses

| No | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|
| 1 | Login sebagai mahasiswa | Login berhasil dan memperoleh JWT | Login berhasil | Berhasil |
| 2 | Mahasiswa melihat daftar pengaduan | Hanya pengaduan miliknya yang ditampilkan | Daftar pengaduan berhasil diambil | Berhasil |
| 3 | Mahasiswa melihat resolusi pengaduan miliknya | Catatan tindak lanjut dapat dilihat | Dua catatan resolusi pengaduan nomor 1 berhasil diambil | Berhasil |
| 4 | Mahasiswa membuat catatan resolusi | Akses ditolak karena khusus staff | HTTP 403 Forbidden | Berhasil |
| 5 | Staff membuat catatan resolusi | Catatan berhasil disimpan | Catatan tersimpan dan dapat dibaca kembali | Berhasil |
| 6 | Staff memperbarui status pengaduan | Status dan riwayat perubahan tersimpan | Perubahan status dan riwayat berhasil diuji | Berhasil |

## 3. Pengujian Circuit Breaker

Pengujian dilakukan dengan menghentikan sementara Complaint Service,
kemudian mengirim permintaan melalui API Gateway.

| No | Skenario | Hasil Pengujian |
|---|---|---|
| 1 | Complaint Service aktif | Permintaan pengaduan berhasil |
| 2 | Complaint Service dihentikan | Permintaan menghasilkan HTTP 503 |
| 3 | Kegagalan berulang | Circuit Breaker berubah menjadi OPEN |
| 4 | Complaint Service dijalankan kembali | Permintaan kembali berhasil |
| 5 | Pemeriksaan status setelah pemulihan | Circuit Breaker kembali CLOSED dengan failures 0 |

**Kesimpulan:** Circuit Breaker berhasil mencegah permintaan terus-menerus
diteruskan ke service yang sedang mengalami gangguan dan kembali normal
setelah service pulih.

## 4. Pengujian Komunikasi Asinkron

Complaint Service mengirim event perubahan status pengaduan melalui
Redis Streams. Resolution Consumer membaca event tersebut dan menyimpan
data event ke MongoDB.

Pengujian sebelumnya juga mencakup mekanisme idempotency, retry,
dead-letter queue (DLQ), dan pemulihan pesan yang belum selesai diproses.

## 5. Pengujian Resilience

| Mekanisme | Implementasi | Keterangan |
|---|---|---|
| Timeout | API Gateway | Membatasi waktu tunggu permintaan ke service |
| Retry | API Gateway | Mengulang permintaan GET/HEAD yang gagal sesuai konfigurasi |
| Circuit Breaker | API Gateway | Membuka circuit setelah kegagalan berulang |

Timeout dan Retry telah diimplementasikan pada API Gateway. Pengujian
terpisah untuk membuktikan perilaku keduanya masih perlu dilengkapi.

## 6. Pengujian Kegagalan Service

Complaint Service dihentikan sementara untuk mensimulasikan gangguan.
API Gateway memberikan respons kegagalan ketika service tidak tersedia.
Setelah Complaint Service dijalankan kembali, permintaan berhasil
dan status Circuit Breaker kembali CLOSED.

## 7. Kesimpulan

Pengujian yang telah dilakukan menunjukkan bahwa autentikasi JWT,
pembatasan hak akses mahasiswa dan staff, komunikasi REST,
penyimpanan catatan resolusi, komunikasi event melalui Redis Streams,
serta pemulihan Circuit Breaker telah berjalan.

Pengujian khusus Timeout dan Retry serta pemeriksaan akhir seluruh
komponen masih perlu diselesaikan sebelum sistem dinyatakan siap
dikumpulkan.

## 8. Pengujian Structured Logging

Pengujian dilakukan dengan mengirim request ke API Gateway dan memeriksa
log container menggunakan Docker Compose.

Hasil pemeriksaan menunjukkan bahwa log berhasil dicatat dalam format JSON
dengan informasi timestamp, level, service, message, request_id, method,
path, status_code, dan duration_ms.

Contoh hasil pengujian:

| Aktivitas | Status HTTP | Level Log |
|---|---:|---|
| Pemeriksaan kesehatan Gateway | 200 | INFO |
| Login mahasiswa | 200 | INFO |
| Mahasiswa melihat pengaduan | 200 | INFO |
| Mahasiswa mencoba membuat resolusi | 403 | WARN dan INFO |
| Mahasiswa melihat resolusi | 200 | INFO |
| Complaint Service mengalami gangguan | 503 | ERROR dan INFO |

Setiap request memiliki request_id unik sehingga aktivitas dan kegagalan
dapat ditelusuri melalui log. Header X-Request-Id juga dikirimkan pada
response.

**Kesimpulan:** Structured Logging API Gateway berhasil diuji melalui
log container Docker. Informasi aktivitas normal, penolakan akses, dan
kegagalan komunikasi service berhasil dicatat.

## 9. Pengujian Timeout dan Retry

**Tujuan:** Menguji mekanisme Timeout dan Retry ketika Complaint Service tidak merespons.

**Skenario:**
1. Complaint Service dibuat tidak merespons sementara menggunakan Docker Pause.
2. Mahasiswa mengirim request GET `/api/complaints` melalui API Gateway.
3. Gateway menjalankan Timeout dan Retry.
4. Complaint Service diaktifkan kembali menggunakan Docker Unpause.
5. Request GET diuji kembali.

**Konfigurasi:**
- Timeout: 5 detik.
- Maksimal Retry: 2 kali.
- Total percobaan: maksimal 3 kali.
- Jeda Retry: 300 ms dan 600 ms.

**Hasil pengujian:**

| Pengujian | Hasil |
|---|---|
| Request saat service tidak merespons | HTTP 503 |
| Durasi request | 15.952,27 ms |
| Pesan error | The operation was aborted due to timeout |
| Request setelah service pulih | HTTP 200 |
| Circuit Breaker | CLOSED |
| Jumlah kegagalan setelah pulih | 0 |

**Kesimpulan:** Timeout dan Retry berhasil diuji pada request GET. Setelah Complaint Service diaktifkan kembali, Gateway berhasil meneruskan request dan Circuit Breaker kembali ke kondisi CLOSED.

