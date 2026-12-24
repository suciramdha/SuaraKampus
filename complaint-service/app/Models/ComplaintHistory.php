<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ComplaintHistory extends Model
{
    protected $fillable = [
        'complaint_id',
        'old_status',
        'new_status',
        'staff_id',
        'staff_name',
        'response',
    ];

    public function complaint()
    {
        return $this->belongsTo(Complaint::class);
    }
}
