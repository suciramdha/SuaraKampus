<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Complaint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ComplaintController extends Controller
{
    /**
     * Membuat pengaduan baru oleh mahasiswa.
     */
    public function store(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        // Hanya mahasiswa yang boleh membuat pengaduan.
        if ($user['role'] !== 'mahasiswa') {
            return response()->json([
                'message' => 'Hanya mahasiswa yang dapat membuat pengaduan.',
            ], 403);
        }

        $validated = $request->validate([
            'category' => 'required|string|max:100',
            'description' => 'required|string',
        ]);

        // student_id diambil dari JWT, bukan dari request pengguna.
        $complaint = DB::transaction(function () use ($validated, $user) {
            $complaint = Complaint::create([
                'student_id' => $user['id'],
                'category' => $validated['category'],
                'description' => $validated['description'],
                'status' => 'diajukan',
            ]);

            // Menyimpan riwayat awal.
            $complaint->histories()->create([
                'old_status' => null,
                'new_status' => 'diajukan',
                'staff_id' => null,
                'staff_name' => null,
                'response' => null,
            ]);

            return $complaint;
        });

        return response()->json([
            'message' => 'Pengaduan berhasil dibuat.',
            'data' => $complaint,
        ], 201);
    }

    /**
     * Menampilkan daftar pengaduan.
     */
    public function index(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $query = Complaint::query();

        if ($user['role'] === 'mahasiswa') {
            // Mahasiswa hanya melihat pengaduan miliknya.
            $query->where('student_id', $user['id']);
        } elseif ($user['role'] !== 'staff') {
            return response()->json([
                'message' => 'Role tidak memiliki akses.',
            ], 403);
        }

        $complaints = $query->latest()->get();

        return response()->json([
            'message' => 'Daftar pengaduan berhasil diambil.',
            'data' => $complaints,
        ], 200);
    }

    /**
     * Menampilkan detail pengaduan beserta riwayat.
     */
    public function show(Request $request, $id)
    {
        $user = $request->attributes->get('auth_user');

        $query = Complaint::with('histories');

        if ($user['role'] === 'mahasiswa') {
            // Mahasiswa hanya boleh melihat pengaduan miliknya.
            $query->where('student_id', $user['id']);
        } elseif ($user['role'] !== 'staff') {
            return response()->json([
                'message' => 'Role tidak memiliki akses.',
            ], 403);
        }

        $complaint = $query->find($id);

        if (!$complaint) {
            return response()->json([
                'message' => 'Pengaduan tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'message' => 'Detail pengaduan berhasil diambil.',
            'data' => $complaint,
        ], 200);
    }

    /**
     * Memperbarui status pengaduan oleh staf.
     */
    public function updateStatus(Request $request, $id)
    {
        $user = $request->attributes->get('auth_user');

        // Hanya staf yang boleh memperbarui status.
        if ($user['role'] !== 'staff') {
            return response()->json([
                'message' => 'Hanya staf yang dapat memperbarui status pengaduan.',
            ], 403);
        }

        $validated = $request->validate([
            'status' => 'required|in:diproses,selesai',
            'response' => 'nullable|string',
        ]);

        $complaint = DB::transaction(function () use ($id, $validated, $user) {

            // Mengunci baris agar perubahan bersamaan tidak saling menimpa.
            $complaint = Complaint::whereKey($id)
                ->lockForUpdate()
                ->first();

            if (!$complaint) {
                return null;
            }

            $allowedTransitions = [
                'diajukan' => 'diproses',
                'diproses' => 'selesai',
            ];

            if (
                !isset($allowedTransitions[$complaint->status]) ||
                $allowedTransitions[$complaint->status] !== $validated['status']
            ) {
                return [
                    'invalid_transition' => true,
                    'current_status' => $complaint->status,
                    'requested_status' => $validated['status'],
                ];
            }

            $oldStatus = $complaint->status;

            $complaint->update([
                'status' => $validated['status'],
            ]);

            // Identitas staf berasal dari JWT.
            $complaint->histories()->create([
                'old_status' => $oldStatus,
                'new_status' => $validated['status'],
                'staff_id' => $user['id'],
                'staff_name' => $user['name'],
                'response' => $validated['response'] ?? null,
            ]);

            return $complaint->fresh()->load('histories');
        });

        if ($complaint === null) {
            return response()->json([
                'message' => 'Pengaduan tidak ditemukan.',
            ], 404);
        }

        if (isset($complaint['invalid_transition'])) {
            return response()->json([
                'message' => 'Perubahan status tidak diperbolehkan.',
                'current_status' => $complaint['current_status'],
                'requested_status' => $complaint['requested_status'],
            ], 422);
        }

        return response()->json([
            'message' => 'Status pengaduan berhasil diperbarui.',
            'data' => $complaint,
        ], 200);
    }
}
