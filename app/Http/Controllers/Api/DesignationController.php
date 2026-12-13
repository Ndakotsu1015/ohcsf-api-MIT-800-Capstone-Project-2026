<?php

namespace App\Http\Controllers\Api;

use App\Models\Designation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class DesignationController extends CrudController
{
    protected string $model = Designation::class;

    protected array $with = ['cadre:id,name'];

    protected array $searchable = ['name'];

    protected array $filterable = ['cadre_id', 'grade_level'];

    protected array $sortable = ['id', 'name', 'grade_level'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'cadre_id' => 'nullable|exists:cadres,id',
            'name' => 'required|string|max:255',
            'grade_level' => 'required|integer|min:1|max:17',
        ];
    }
}
