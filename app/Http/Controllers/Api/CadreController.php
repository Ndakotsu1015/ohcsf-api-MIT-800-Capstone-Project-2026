<?php

namespace App\Http\Controllers\Api;

use App\Models\Cadre;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class CadreController extends CrudController
{
    protected string $model = Cadre::class;

    protected array $withCount = ['employees', 'designations'];

    protected array $searchable = ['name', 'code'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:20',
            'description' => 'nullable|string',
        ];
    }
}
