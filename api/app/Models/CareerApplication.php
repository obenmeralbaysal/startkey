<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CareerApplication extends Model
{
    protected $fillable = [
        'full_name',
        'email',
        'mobile',
        'application_type',
        'birth_date',
        'gender',
        'message',
        'cv_path',
        'cv_original_name',
        'ip_address',
        'reonix_synced_at',
    ];

    protected $casts = [
        'birth_date' => 'date',
        'reonix_synced_at' => 'datetime',
    ];
}
