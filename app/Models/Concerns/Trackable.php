<?php

namespace App\Models\Concerns;

use App\Models\WorkflowEvent;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Str;

/**
 * Gives a workflow record a reference number (e.g. OHCSF/DEP/2026/00042),
 * a QR verification token and a tracking timeline.
 * The using model defines REF_CODE, or overrides refCode().
 */
trait Trackable
{
    public static function bootTrackable(): void
    {
        static::creating(function ($model) {
            $model->qr_token ??= (string) Str::uuid();
            if (! $model->ref_no) {
                $year = ($model->created_at ?? now())->format('Y');
                $prefix = 'OHCSF/'.$model->refCode()."/{$year}/";
                $last = static::where('ref_no', 'like', $prefix.'%')->max('ref_no');
                $model->ref_no = $prefix.str_pad((string) ((int) substr((string) $last, -5) + 1), 5, '0', STR_PAD_LEFT);
            }
        });
    }

    public function refCode(): string
    {
        return static::REF_CODE;
    }

    public function events(): MorphMany
    {
        return $this->morphMany(WorkflowEvent::class, 'trackable')->orderBy('created_at')->orderBy('id');
    }

    public function track(string $stage, string $title, ?string $note = null): WorkflowEvent
    {
        return $this->events()->create([
            'stage' => $stage, 'title' => $title, 'note' => $note,
            'user_id' => auth()->id(), 'created_at' => now(),
        ]);
    }
}
