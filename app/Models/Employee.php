<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class Employee extends Model
{
    use LogsActivity, SoftDeletes;

    /** Statutory exit: 60 years of age or 35 years of pensionable service, whichever comes first. */
    public const RETIREMENT_AGE = 60;

    public const MAX_SERVICE_YEARS = 35;

    protected $guarded = ['id'];

    protected $casts = [
        'date_of_birth' => 'date:Y-m-d',
        'date_of_first_appointment' => 'date:Y-m-d',
        'date_of_present_appointment' => 'date:Y-m-d',
        'date_of_confirmation' => 'date:Y-m-d',
        'qualifications' => 'array',
        'enrolled_at' => 'datetime',
        'verified_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        // Every officer gets a QR token for their ID card / verification link.
        static::creating(fn (Employee $e) => $e->qr_token ??= (string) Str::uuid());
    }

    protected $appends = ['full_name', 'age', 'years_in_service', 'retirement_date', 'photo_url'];

    public function state(): BelongsTo { return $this->belongsTo(State::class); }
    public function lga(): BelongsTo { return $this->belongsTo(Lga::class); }
    public function ministry(): BelongsTo { return $this->belongsTo(Ministry::class); }
    public function department(): BelongsTo { return $this->belongsTo(Department::class); }
    public function unit(): BelongsTo { return $this->belongsTo(Unit::class); }
    public function cadre(): BelongsTo { return $this->belongsTo(Cadre::class); }
    public function designation(): BelongsTo { return $this->belongsTo(Designation::class); }
    public function gradeLevel(): BelongsTo { return $this->belongsTo(GradeLevel::class); }

    public function deployments(): HasMany { return $this->hasMany(Deployment::class)->latest('effective_date')->latest('id'); }
    public function redeploymentRequests(): HasMany { return $this->hasMany(RedeploymentRequest::class)->latest(); }
    public function reportingLogs(): HasMany { return $this->hasMany(ReportingLog::class)->latest('reported_at'); }
    public function biometric(): HasOne { return $this->hasOne(Biometric::class); }
    public function enroller(): BelongsTo { return $this->belongsTo(User::class, 'enrolled_by'); }
    public function leaveRequests(): HasMany { return $this->hasMany(LeaveRequest::class)->latest('start_date'); }
    public function trainings(): HasMany { return $this->hasMany(TrainingParticipant::class); }
    public function promotions(): HasMany { return $this->hasMany(Promotion::class)->latest('year'); }
    public function appraisals(): HasMany { return $this->hasMany(Appraisal::class)->latest('year'); }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} ".($this->middle_name ? "{$this->middle_name} " : '')."{$this->last_name}");
    }

    public function getAgeAttribute(): ?int
    {
        return $this->date_of_birth?->age;
    }

    public function getYearsInServiceAttribute(): ?int
    {
        return $this->date_of_first_appointment ? (int) $this->date_of_first_appointment->diffInYears(now()) : null;
    }

    public function getRetirementDateAttribute(): ?string
    {
        if (! $this->date_of_birth || ! $this->date_of_first_appointment) {
            return null;
        }
        $byAge = Carbon::parse($this->date_of_birth)->addYears(self::RETIREMENT_AGE);
        $byService = Carbon::parse($this->date_of_first_appointment)->addYears(self::MAX_SERVICE_YEARS);

        return $byAge->min($byService)->toDateString();
    }

    public function getPhotoUrlAttribute(): ?string
    {
        if (! $this->photo) {
            return null;
        }

        return str_starts_with($this->photo, 'http') ? $this->photo : asset($this->photo);
    }
}
