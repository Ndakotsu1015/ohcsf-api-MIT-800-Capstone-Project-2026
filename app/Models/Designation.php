<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Designation extends Model
{
    use LogsActivity;

    protected $guarded = ['id'];

    public function cadre(): BelongsTo
    {
        return $this->belongsTo(Cadre::class);
    }
}
