<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReportingLog extends Model
{
    use LogsActivity;

    public const METHODS = ['QR Scan', 'Biometric', 'Manual'];

    protected $guarded = ['id'];

    protected $casts = ['reported_at' => 'datetime', 'on_time' => 'boolean'];

    public function deployment(): BelongsTo { return $this->belongsTo(Deployment::class); }
    public function employee(): BelongsTo { return $this->belongsTo(Employee::class); }
    public function ministry(): BelongsTo { return $this->belongsTo(Ministry::class); }
    public function verifier(): BelongsTo { return $this->belongsTo(User::class, 'verified_by'); }

    public function activityLabel(): string
    {
        return 'Reporting for deployment #'.$this->deployment_id;
    }
}
