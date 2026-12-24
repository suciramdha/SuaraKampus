<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Membuat tabel riwayat pengaduan.
     */
    public function up(): void
    {
        Schema::create('complaint_histories', function (Blueprint $table) {
            $table->id();

            // Menghubungkan riwayat dengan pengaduan
            $table->foreignId('complaint_id')
                ->constrained('complaints')
                ->restrictOnDelete();

            // Mencatat perubahan status
            $table->string('old_status', 30)->nullable();
            $table->string('new_status', 30);

            // Identitas staf yang melakukan perubahan
            $table->unsignedBigInteger('staff_id')->nullable();
            $table->string('staff_name', 100)->nullable();

            // Tanggapan dari staf
            $table->text('response')->nullable();

            // Waktu pembuatan dan pembaruan riwayat
            $table->timestamps();
        });
    }

    /**
     * Menghapus tabel riwayat jika migration di-rollback.
     */
    public function down(): void
    {
        Schema::dropIfExists('complaint_histories');
    }
};
