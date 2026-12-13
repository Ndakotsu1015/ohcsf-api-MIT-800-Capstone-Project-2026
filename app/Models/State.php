<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class State extends Model
{
    protected $guarded = ['id'];

    public function zone(): BelongsTo
    {
        return $this->belongsTo(GeopoliticalZone::class, 'geopolitical_zone_id');
    }

    public function lgas(): HasMany
    {
        return $this->hasMany(Lga::class);
    }
}
