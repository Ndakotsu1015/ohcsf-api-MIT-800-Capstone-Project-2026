<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Biometric extends Model
{
    use LogsActivity;

    public const FINGERS = ['R1' => 'Right thumb', 'R2' => 'Right index', 'R3' => 'Right middle', 'R4' => 'Right ring', 'R5' => 'Right little',
        'L1' => 'Left thumb', 'L2' => 'Left index', 'L3' => 'Left middle', 'L4' => 'Left ring', 'L5' => 'Left little'];

    protected $guarded = ['id'];

    protected $hidden = ['template_hash'];

    protected $casts = ['fingers' => 'array', 'captured_at' => 'datetime', 'last_verified_at' => 'datetime'];

    protected $appends = ['face_url'];

    public function employee(): BelongsTo { return $this->belongsTo(Employee::class); }
    public function capturer(): BelongsTo { return $this->belongsTo(User::class, 'captured_by'); }

    public function getFaceUrlAttribute(): ?string
    {
        return $this->face_image ? asset($this->face_image) : null;
    }

    public function activityLabel(): string
    {
        return 'Biometrics of employee #'.$this->employee_id;
    }
}
