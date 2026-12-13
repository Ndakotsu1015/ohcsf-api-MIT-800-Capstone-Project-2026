<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Agency extends Model
{
    use LogsActivity;

    protected $guarded = ['id'];

    public function ministry(): BelongsTo
    {
        return $this->belongsTo(Ministry::class);
    }
}
