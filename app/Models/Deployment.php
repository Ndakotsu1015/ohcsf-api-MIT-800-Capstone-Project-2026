<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use App\Models\Concerns\Trackable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Deployment extends Model
{
    use LogsActivity, Trackable;

    public const TYPES = ['Deployment', 'Re-Deployment'];

    public const CATEGORIES = ['General', 'Special', 'Compassionate', 'Secondment', 'Disciplinary'];

    protected $guarded = ['id'];

    protected $casts = [
        'effective_date' => 'date:Y-m-d', 'reporting_deadline' => 'date:Y-m-d',
        'decided_at' => 'datetime', 'letter_issued_at' => 'datetime', 'reported_at' => 'datetime',
    ];

    public function refCode(): string
    {
        return $this->type === 'Re-Deployment' ? 'RDP' : 'DEP';
    }

    public function employee(): BelongsTo { return $this->belongsTo(Employee::class); }
    public function fromMinistry(): BelongsTo { return $this->belongsTo(Ministry::class, 'from_ministry_id'); }
    public function fromDepartment(): BelongsTo { return $this->belongsTo(Department::class, 'from_department_id'); }
    public function toMinistry(): BelongsTo { return $this->belongsTo(Ministry::class, 'to_ministry_id'); }
    public function toDepartment(): BelongsTo { return $this->belongsTo(Department::class, 'to_department_id'); }
    public function toUnit(): BelongsTo { return $this->belongsTo(Unit::class, 'to_unit_id'); }
    public function toState(): BelongsTo { return $this->belongsTo(State::class, 'to_state_id'); }
    public function request(): BelongsTo { return $this->belongsTo(RedeploymentRequest::class, 'request_id'); }
    public function requester(): BelongsTo { return $this->belongsTo(User::class, 'requested_by'); }
    public function approver(): BelongsTo { return $this->belongsTo(User::class, 'approved_by'); }
    public function reportingLog(): HasOne { return $this->hasOne(ReportingLog::class)->latestOfMany(); }

    public function activityLabel(): string
    {
        return $this->ref_no ?? $this->type.' #'.$this->getKey();
    }
}
