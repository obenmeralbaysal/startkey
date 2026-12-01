<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppraisalRequest extends Model
{
    protected $fillable = [
        'full_name',
        'phone',
        'email',
        'ada',
        'pafta',
        'parsel',
        'address',
        'requested_at',
        'ip_address',
        'reonix_synced_at',
    ];

    protected $casts = [
        'requested_at' => 'datetime',
        'reonix_synced_at' => 'datetime',
    ];
}
