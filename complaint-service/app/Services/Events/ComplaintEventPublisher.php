<?php

namespace App\Services\Events;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Str;
use Throwable;

class ComplaintEventPublisher
{
    private const STREAM = 'suarakampus:complaint-events';

    /**
     * Mengirim event perubahan status pengaduan
     * ke Redis Streams.
     */
    public function publishStatusChanged(
        array $data,
        ?string $requestId = null
    ): bool {
        $event = [
            'id' => (string) Str::uuid(),
            'type' => 'complaint.status_changed',
            'occurred_at' => now()->toISOString(),
            'request_id' => $requestId ?: (string) Str::uuid(),
            'data' => $data,
        ];

        try {
            $payload = json_encode(
                $event,
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
            );

            if ($payload === false) {
                throw new \RuntimeException(
                    'Gagal mengubah event menjadi JSON.'
                );
            }

            Redis::connection()->client()->executeRaw([
                'XADD',
                self::STREAM,
                'MAXLEN',
                '~',
                '10000',
                '*',
                'id',
                $event['id'],
                'type',
                $event['type'],
                'occurred_at',
                $event['occurred_at'],
                'request_id',
                $event['request_id'],
                'data',
                $payload,
            ]);

            Log::info('Complaint event berhasil diterbitkan.', [
                'event_id' => $event['id'],
                'event_type' => $event['type'],
                'request_id' => $event['request_id'],
                'stream' => self::STREAM,
            ]);

            return true;
        } catch (Throwable $exception) {
            // Kegagalan Redis tidak membatalkan perubahan
            // pengaduan yang sudah berhasil disimpan di MySQL.
            Log::warning('Gagal menerbitkan complaint event.', [
                'event_id' => $event['id'],
                'event_type' => $event['type'],
                'request_id' => $event['request_id'],
                'error' => $exception->getMessage(),
            ]);

            return false;
        }
    }
}
