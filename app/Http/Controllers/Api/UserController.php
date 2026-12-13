<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class UserController extends CrudController
{
    protected string $model = User::class;

    protected array $with = ['ministry:id,name,acronym', 'employee:id,title,first_name,last_name,file_no,gender,photo,date_of_birth,date_of_first_appointment'];

    protected array $searchable = ['name', 'email'];

    protected array $filterable = ['role', 'is_active', 'ministry_id'];

    protected array $sortable = ['id', 'name', 'email', 'last_login_at', 'created_at'];

    protected array $writeRoles = ['super_admin'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', Rule::unique('users')->ignore($record?->id)],
            'password' => [$record ? 'nullable' : 'required', 'string', 'min:8'],
            'role' => ['required', Rule::in(array_keys(User::ROLES))],
            'employee_id' => 'nullable|exists:employees,id',
            'ministry_id' => 'nullable|exists:ministries,id',
            'is_active' => 'boolean',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        if (empty($data['password'])) {
            unset($data['password']);
        }

        return $data;
    }
}
