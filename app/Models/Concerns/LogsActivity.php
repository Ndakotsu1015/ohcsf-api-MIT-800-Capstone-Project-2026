<?php

namespace App\Models\Concerns;

use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Model;

/**
 * Records create/update/delete events of a model in the activity log.
 * Logging is skipped while seeding (no authenticated request).
 */
trait LogsActivity
{
    public static function bootLogsActivity(): void
    {
        foreach (['created', 'updated', 'deleted'] as $event) {
            static::$event(function (Model $model) use ($event) {
                if (app()->runningInConsole() && ! app()->runningUnitTests()) {
                    return;
                }
                ActivityLog::create([
                    'user_id' => auth()->id(),
                    'action' => $event,
                    'subject_type' => class_basename($model),
                    'subject_id' => $model->getKey(),
                    'description' => ucfirst($event).' '.class_basename($model).' "'.$model->activityLabel().'"',
                    'ip_address' => request()?->ip(),
                ]);
            });
        }
    }

    public function activityLabel(): string
    {
        return (string) ($this->name ?? $this->title ?? $this->full_name ?? '#'.$this->getKey());
    }
}
