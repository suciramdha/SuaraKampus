<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Throwable;

class VerifyGatewayToken
{
    public function handle(Request $request, Closure $next)
    {
        $authHeader = $request->header('Authorization');

        if (!$authHeader || !str_starts_with($authHeader, 'Bearer ')) {
            return response()->json([
                'message' => 'Token tidak ditemukan.',
            ], 401);
        }

        $token = substr($authHeader, 7);
        $secret = env('JWT_SECRET');

        if (!$secret) {
            return response()->json([
                'message' => 'Konfigurasi JWT_SECRET belum tersedia.',
            ], 500);
        }

        try {
            $decoded = JWT::decode(
                $token,
                new Key($secret, 'HS256')
            );

            if (($decoded->iss ?? null) !== 'suara-kampus') {
                return response()->json([
                    'message' => 'Penerbit token tidak valid.',
                ], 401);
            }

            if (!isset($decoded->sub, $decoded->role, $decoded->name)) {
                return response()->json([
                    'message' => 'Identitas token tidak lengkap.',
                ], 401);
            }

            $request->attributes->set('auth_user', [
                'id' => (int) $decoded->sub,
                'name' => $decoded->name,
                'role' => $decoded->role,
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'message' => 'Token tidak valid atau sudah kedaluwarsa.',
            ], 401);
        }

        return $next($request);
    }
}
