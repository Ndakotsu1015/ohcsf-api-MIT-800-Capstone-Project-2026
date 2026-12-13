<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GradeLevel extends Model
{
    use LogsActivity;

    protected $guarded = ['id'];

    protected $casts = ['min_salary' => 'float', 'max_salary' => 'float'];

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }
}
