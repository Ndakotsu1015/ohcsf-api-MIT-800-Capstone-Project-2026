<?php

namespace App\Http\Controllers\Api;

use App\Models\Department;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class DepartmentController extends CrudController
{
    protected string $model = Department::class;

    protected array $with = ['ministry:id,name,acronym'];

    protected array $withCount = ['units', 'employees'];

    protected array $searchable = ['name', 'code'];

    protected array $filterable = ['ministry_id', 'is_technical'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'ministry_id' => 'required|exists:ministries,id',
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:20',
            'is_technical' => 'boolean',
        ];
    }
}
