<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Complaint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ComplaintController extends Controller
{
    /**
     * Membuat pengaduan baru.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'student_id' => 'required|integer',
            'category' => 'required|string|max:100',
            'description' => 'required|string',
        ]);

        // Menyimpan pengaduan dan riwayat dalam satu transaksi.
        $complaint = DB::transaction(function () use ($validated) {

            // Menyimpan data pengaduan.
            $complaint = Complaint::create([
                'student_id' => $validated['student_id'],
                'category' => $validated['category'],
                'description' => $validated['description'],
                'status' => 'diajukan',
            ]);

            // Menyimpan riwayat awal pengaduan.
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
    public function index()
    {
        $complaints = Complaint::latest()->get();

        return response()->json([
            'message' => 'Daftar pengaduan berhasil diambil.',
            'data' => $complaints,
        ], 200);
    }

    /**
     * Menampilkan detail satu pengaduan.
     */
    public function show($id)
    {
        $complaint = Complaint::find($id);

        if (!$complaint) {
            return response()->json([
                'message' => 'Pengaduan tidak ditemukan.'
            ], 404);
        }

        return response()->json([
            'message' => 'Detail pengaduan berhasil diambil.',
            'data' => $complaint,
        ], 200);
    }
}
