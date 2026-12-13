<?php

namespace App\Http\Controllers\Api;

use App\Models\GradeLevel;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class GradeLevelController extends CrudController
{
    protected string $model = GradeLevel::class;

    protected array $withCount = ['employees'];

    protected array $searchable = ['name', 'category'];

    protected array $filterable = ['category'];

    protected array $sortable = ['id', 'level', 'name'];

    protected string $defaultSort = 'level';

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'level' => 'required|integer|min:1|max:17|unique:grade_levels,level'.($record ? ','.$record->id : ''),
            'name' => 'required|string|max:20',
            'category' => 'required|in:Junior,Senior,Management',
            'min_salary' => 'required|numeric|min:0',
            'max_salary' => 'required|numeric|gte:min_salary',
        ];
    }
}
