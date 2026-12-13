<?php

namespace App\Http\Controllers\Api;

use App\Models\Ministry;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class MinistryController extends CrudController
{
    protected string $model = Ministry::class;

    protected array $withCount = ['agencies', 'departments', 'employees'];

    protected array $searchable = ['name', 'acronym', 'sector'];

    protected array $filterable = ['sector'];

    protected array $sortable = ['id', 'name', 'acronym', 'employees_count'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'name' => 'required|string|max:255',
            'acronym' => 'nullable|string|max:20',
            'sector' => 'nullable|string|max:100',
            'permanent_secretary' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
            'website' => 'nullable|string|max:255',
        ];
    }
}
