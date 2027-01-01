<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Complaint;
use App\Services\Events\ComplaintEventPublisher;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ComplaintController extends Controller
{
    /**
     * Menampilkan daftar pengaduan.
     */
    public function index(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        $query = Complaint::with('histories')->latest();

        // Mahasiswa hanya dapat melihat pengaduan miliknya.
        if ($user['role'] === 'mahasiswa') {
            $query->where('student_id', $user['id']);
        }

        $complaints = $query->get();

        // Identitas pelapor anonim disembunyikan dari petugas.
        if ($user['role'] === 'staff') {
            $complaints->each(function ($complaint) {
                if ($complaint->is_anonymous) {
                    $complaint->makeHidden([
                        'student_id',
                        'student_name',
                    ]);
                }
            });
        }

        return response()->json([
            'message' => 'Daftar pengaduan berhasil diambil.',
            'data' => $complaints,
        ], 200);
    }

    /**
     * Menampilkan detail satu pengaduan.
     */
    public function show(Request $request, $id)
    {
        $user = $request->attributes->get('auth_user');

        $complaint = Complaint::with('histories')->find($id);

        if (!$complaint) {
            return response()->json([
                'message' => 'Pengaduan tidak ditemukan.',
            ], 404);
        }

        // Mahasiswa hanya dapat melihat pengaduan miliknya.
        if (
            $user['role'] === 'mahasiswa' &&
            (string) $complaint->student_id !== (string) $user['id']
        ) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk melihat pengaduan ini.',
            ], 403);
        }

        // Petugas tidak menerima identitas pelapor anonim.
        if ($user['role'] === 'staff' && $complaint->is_anonymous) {
            $complaint->makeHidden([
                'student_id',
                'student_name',
            ]);
        }

        return response()->json([
            'message' => 'Detail pengaduan berhasil diambil.',
            'data' => $complaint,
        ], 200);
    }

    /**
     * Mahasiswa membuat pengaduan baru.
     */
    public function store(Request $request)
    {
        $user = $request->attributes->get('auth_user');

        if ($user['role'] !== 'mahasiswa') {
            return response()->json([
                'message' => 'Hanya mahasiswa yang dapat membuat pengaduan.',
            ], 403);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'required|string',
            'category' => 'required|string|max:100',
            'is_anonymous' => 'sometimes|boolean',
        ]);

        $complaint = DB::transaction(function () use ($validated, $user) {
            $complaint = Complaint::create([
                'student_id' => $user['id'],
                'student_name' => $user['name'],
                'title' => $validated['title'],
                'description' => $validated['description'],
                'category' => $validated['category'],
                'status' => 'diajukan',
                'is_anonymous' => $validated['is_anonymous'] ?? false,
            ]);

            $complaint->histories()->create([
                'old_status' => null,
                'new_status' => 'diajukan',
                'staff_id' => null,
                'staff_name' => null,
                'response' => null,
            ]);

            return $complaint->fresh()->load('histories');
        });

        return response()->json([
            'message' => 'Pengaduan berhasil dibuat.',
            'data' => $complaint,
        ], 201);
    }

    /**
     * Staff memperbarui status pengaduan.
     * Event diterbitkan setelah transaksi MySQL berhasil.
     */
    public function updateStatus(
        Request $request,
        $id,
        ComplaintEventPublisher $publisher
    ) {
        $user = $request->attributes->get('auth_user');

        if ($user['role'] !== 'staff') {
            return response()->json([
                'message' => 'Hanya staf yang dapat memperbarui status pengaduan.',
            ], 403);
        }

        $validated = $request->validate([
            'status' => 'required|in:diproses,selesai',
            'response' => 'nullable|string',
        ]);

        $result = DB::transaction(function () use ($id, $validated, $user) {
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

            $complaint->histories()->create([
                'old_status' => $oldStatus,
                'new_status' => $validated['status'],
                'staff_id' => $user['id'],
                'staff_name' => $user['name'],
                'response' => $validated['response'] ?? null,
            ]);

            return [
                'complaint' => $complaint->fresh()->load('histories'),
                'old_status' => $oldStatus,
            ];
        });

        if ($result === null) {
            return response()->json([
                'message' => 'Pengaduan tidak ditemukan.',
            ], 404);
        }

        if (isset($result['invalid_transition'])) {
            return response()->json([
                'message' => 'Perubahan status tidak diperbolehkan.',
                'current_status' => $result['current_status'],
                'requested_status' => $result['requested_status'],
            ], 422);
        }

        $complaint = $result['complaint'];
        $oldStatus = $result['old_status'];

        // Event internal tetap membawa student_id untuk kebutuhan sistem.
        $publisher->publishStatusChanged([
            'complaint_id' => $complaint->id,
            'student_id' => $complaint->student_id,
            'category' => $complaint->category,
            'old_status' => $oldStatus,
            'new_status' => $complaint->status,
            'staff_id' => $user['id'],
            'staff_name' => $user['name'],
            'response' => $validated['response'] ?? null,
        ], $request->header('X-Request-Id'));

        // Identitas pelapor anonim disembunyikan dari respons petugas.
        if ($complaint->is_anonymous) {
            $complaint->makeHidden([
                'student_id',
                'student_name',
            ]);
        }

        return response()->json([
            'message' => 'Status pengaduan berhasil diperbarui.',
            'data' => $complaint,
        ], 200);
    }
}