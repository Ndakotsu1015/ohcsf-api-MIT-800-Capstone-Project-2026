<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\HandlesApproval;
use App\Models\LeaveRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class LeaveRequestController extends CrudController
{
    use HandlesApproval;

    protected string $model = LeaveRequest::class;

    protected array $with = [
        'employee:id,title,first_name,middle_name,last_name,file_no,gender,ministry_id,photo,date_of_birth,date_of_first_appointment',
        'employee.ministry:id,acronym,name', 'leaveType', 'reliefOfficer:id,first_name,last_name', 'approver:id,name',
    ];

    protected array $searchable = ['employee.first_name', 'employee.last_name', 'employee.file_no', 'reason'];

    protected array $filterable = ['status', 'leave_type_id', 'employee_id'];

    protected array $sortable = ['id', 'start_date', 'created_at', 'days'];

    protected string $defaultSort = '-created_at';

    protected array $writeRoles = [];

    protected function scopeIndex(Builder $query, Request $request): void
    {
        if ($request->boolean('current')) {
            $today = now()->toDateString();
            $query->where('status', 'Approved')->where('start_date', '<=', $today)->where('end_date', '>=', $today);
        }
        // Staff users only see their own leave.
        $user = $request->user();
        if ($user->hasRole('staff') && $user->employee_id) {
            $query->where('employee_id', $user->employee_id);
        }
    }

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'employee_id' => 'required|exists:employees,id',
            'leave_type_id' => 'required|exists:leave_types,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'reason' => 'nullable|string|max:1000',
            'relief_officer_id' => 'nullable|different:employee_id|exists:employees,id',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        $user = $request->user();
        if ($user->hasRole('staff')) {
            $data['employee_id'] = $user->employee_id;
        }
        // Working days only (Mon–Fri).
        $data['days'] = Carbon::parse($data['start_date'])->diffInWeekdays(Carbon::parse($data['end_date'])->addDay());
        if (! $record) {
            $data['status'] = 'Pending';
        }

        return $data;
    }
}
