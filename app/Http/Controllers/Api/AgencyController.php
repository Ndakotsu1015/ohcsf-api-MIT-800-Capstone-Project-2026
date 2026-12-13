<?php

namespace App\Http\Controllers\Api;

use App\Models\Agency;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AgencyController extends CrudController
{
    protected string $model = Agency::class;

    protected array $with = ['ministry:id,name,acronym'];

    protected array $searchable = ['name', 'acronym'];

    protected array $filterable = ['ministry_id'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'ministry_id' => 'required|exists:ministries,id',
            'name' => 'required|string|max:255',
            'acronym' => 'nullable|string|max:30',
        ];
    }
}
