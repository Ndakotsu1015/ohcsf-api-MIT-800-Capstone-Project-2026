<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use App\Models\Concerns\Trackable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RedeploymentRequest extends Model
{
    use LogsActivity, Trackable;

    public const REF_CODE = 'RRQ';

    public const REASONS = [
        'Spouse Location', 'Health / Medical', 'Career Development', 'Skill Mismatch',
        'Security Concerns', 'Family Responsibilities', 'Staff Rationalisation', 'Further Studies',
    ];

    protected $guarded = ['id'];

    protected $casts = ['decided_at' => 'datetime'];

    public function employee(): BelongsTo { return $this->belongsTo(Employee::class); }
    public function currentMinistry(): BelongsTo { return $this->belongsTo(Ministry::class, 'current_ministry_id'); }
    public function preferredMinistry(): BelongsTo { return $this->belongsTo(Ministry::class, 'preferred_ministry_id'); }
    public function preferredState(): BelongsTo { return $this->belongsTo(State::class, 'preferred_state_id'); }
    public function submitter(): BelongsTo { return $this->belongsTo(User::class, 'submitted_by'); }
    public function approver(): BelongsTo { return $this->belongsTo(User::class, 'approved_by'); }
    public function deployment(): BelongsTo { return $this->belongsTo(Deployment::class); }

    public function activityLabel(): string
    {
        return $this->ref_no ?? 'Request #'.$this->getKey();
    }
}
