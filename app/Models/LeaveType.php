<?php

namespace App\Models;

use App\Models\Concerns\LogsActivity;
use Illuminate\Database\Eloquent\Model;

class LeaveType extends Model
{
    use LogsActivity;

    protected $guarded = ['id'];

    protected $casts = ['is_paid' => 'boolean'];
}
