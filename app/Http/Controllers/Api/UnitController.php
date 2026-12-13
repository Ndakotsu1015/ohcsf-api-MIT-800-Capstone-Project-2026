<?php

namespace App\Http\Controllers\Api;

use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class UnitController extends CrudController
{
    protected string $model = Unit::class;

    protected array $with = ['department:id,name,ministry_id'];

    protected array $searchable = ['name'];

    protected array $filterable = ['department_id'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'department_id' => 'required|exists:departments,id',
            'name' => 'required|string|max:255',
        ];
    }
}
