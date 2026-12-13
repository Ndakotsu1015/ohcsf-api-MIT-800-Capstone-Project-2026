<?php

namespace App\Http\Controllers\Api;

use App\Models\LeaveType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class LeaveTypeController extends CrudController
{
    protected string $model = LeaveType::class;

    protected array $searchable = ['name'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'name' => 'required|string|max:255',
            'days_allowed' => 'required|integer|min:1|max:365',
            'is_paid' => 'boolean',
            'color' => 'nullable|string|max:20',
            'description' => 'nullable|string',
        ];
    }
}
