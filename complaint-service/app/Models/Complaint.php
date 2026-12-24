<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Complaint extends Model
{
    protected $fillable = [
        'student_id',
        'category',
        'description',
        'status',
    ];

    public function histories(): HasMany
    {
        return $this->hasMany(ComplaintHistory::class);
    }
}
