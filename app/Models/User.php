<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLES = [
        'super_admin' => 'System Administrator',
        'hocsf' => 'Head of the Civil Service',
        'permanent_secretary' => 'Permanent Secretary',
        'director' => 'Director',
        'hr_officer' => 'DAR Officer',
        'staff' => 'Staff',
    ];

    /** Roles allowed to approve postings, leave and promotions. */
    public const APPROVERS = ['super_admin', 'hocsf', 'permanent_secretary', 'director'];

    protected $fillable = ['name', 'email', 'password', 'role', 'employee_id', 'ministry_id', 'is_active', 'last_login_at'];

    protected $hidden = ['password', 'remember_token'];

    protected $appends = ['role_label'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function ministry(): BelongsTo
    {
        return $this->belongsTo(Ministry::class);
    }

    public function getRoleLabelAttribute(): string
    {
        return self::ROLES[$this->role] ?? ucfirst($this->role);
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function canApprove(): bool
    {
        return $this->hasRole(...self::APPROVERS);
    }
}
