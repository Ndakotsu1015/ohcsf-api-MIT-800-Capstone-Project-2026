<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\HandlesApproval;
use App\Models\Deployment;
use App\Models\Employee;
use App\Models\Setting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * Deployments (first posting of an officer to an MDA / duty station) and
 * Re-Deployments (movement between MDAs). Approval moves the officer's
 * record and issues a QR-verifiable deployment letter.
 */
class DeploymentController extends CrudController
{
    use HandlesApproval;

    protected string $model = Deployment::class;

    public const EMPLOYEE_COLUMNS = 'employee:id,title,first_name,middle_name,last_name,file_no,ippis_no,gender,grade_level_id,designation_id,photo,date_of_birth,date_of_first_appointment,qr_token';

    protected array $with = [
        self::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,level,name', 'employee.designation:id,name',
        'fromMinistry:id,name,acronym', 'toMinistry:id,name,acronym', 'toDepartment:id,name', 'toState:id,name',
        'reportingLog',
    ];

    protected array $showWith = [
        self::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,level,name', 'employee.designation:id,name', 'employee.cadre:id,name',
        'fromMinistry:id,name,acronym', 'fromDepartment:id,name', 'toMinistry:id,name,acronym', 'toDepartment:id,name',
        'toUnit:id,name', 'toState:id,name', 'requester:id,name,role', 'approver:id,name,role',
        'events.user:id,name,role', 'reportingLog.verifier:id,name', 'request:id,ref_no,reason_category',
    ];

    protected array $searchable = ['ref_no', 'duty_station', 'employee.first_name', 'employee.last_name', 'employee.ippis_no', 'employee.file_no'];

    protected array $filterable = ['status', 'type', 'category', 'to_ministry_id', 'from_ministry_id', 'employee_id', 'to_state_id'];

    protected array $sortable = ['id', 'ref_no', 'effective_date', 'created_at', 'status', 'decided_at'];

    protected string $defaultSort = '-created_at';

    protected array $writeRoles = ['super_admin', 'hr_officer', 'director', 'permanent_secretary', 'hocsf'];

    protected function scopeIndex(Builder $query, Request $request): void
    {
        if ($request->user()?->hasRole('staff')) {
            $query->where('employee_id', $request->user()->employee_id ?? 0);
        }
        if ($request->filled('statuses')) {
            $query->whereIn('status', explode(',', (string) $request->query('statuses')));
        }
        if ($request->boolean('awaiting_report')) {
            $query->where('status', 'Approved');
        }
        if ($request->filled('from')) {
            $query->whereDate('effective_date', '>=', $request->query('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('effective_date', '<=', $request->query('to'));
        }
        if ($request->filled('ministry_id')) {
            $m = $request->query('ministry_id');
            $query->where(fn ($q) => $q->where('to_ministry_id', $m)->orWhere('from_ministry_id', $m));
        }
    }

    public function show(int $id): JsonResponse
    {
        $record = Deployment::with($this->showWith)->findOrFail($id);
        $user = request()->user();
        if ($user->hasRole('staff') && $record->employee_id !== $user->employee_id) {
            return response()->json(['message' => 'You can only view your own deployments.'], 403);
        }

        return response()->json(['data' => $record]);
    }

    /** Counts used by the module header cards. */
    public function stats(Request $request): JsonResponse
    {
        $q = Deployment::query()->when($request->filled('type'), fn ($q) => $q->where('type', $request->query('type')));
        if ($request->user()->hasRole('staff')) {
            $q->where('employee_id', $request->user()->employee_id ?? 0);
        }
        $rows = (clone $q)->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');

        return response()->json([
            'total' => $rows->sum(),
            'pending' => (int) ($rows['Pending'] ?? 0),
            'approved' => (int) ($rows['Approved'] ?? 0),
            'reported' => (int) ($rows['Reported'] ?? 0),
            'rejected' => (int) ($rows['Rejected'] ?? 0),
            'overdue' => (clone $q)->where('status', 'Approved')->whereDate('reporting_deadline', '<', now())->count(),
            'this_month' => (clone $q)->where('created_at', '>=', now()->startOfMonth())->count(),
        ]);
    }

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'employee_id' => 'required|exists:employees,id',
            'type' => ['required', Rule::in(Deployment::TYPES)],
            'category' => ['required', Rule::in(Deployment::CATEGORIES)],
            'to_ministry_id' => 'required|exists:ministries,id',
            'to_department_id' => ['nullable', Rule::exists('departments', 'id')->where('ministry_id', $request->input('to_ministry_id'))],
            'to_unit_id' => ['nullable', Rule::exists('units', 'id')->where('department_id', $request->input('to_department_id'))],
            'to_state_id' => 'required|exists:states,id',
            'duty_station' => 'required|string|max:255',
            'reason' => 'required|string|max:2000',
            'effective_date' => 'required|date',
            'reporting_deadline' => 'nullable|date|after_or_equal:effective_date',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        if ($record && $record->status !== 'Pending') {
            abort(response()->json(['message' => "A {$record->status} deployment can no longer be edited."], 422));
        }
        if (! $record) {
            $employee = Employee::findOrFail($data['employee_id']);
            if ($data['type'] === 'Re-Deployment' && (int) $data['to_ministry_id'] === $employee->ministry_id && empty($data['to_department_id'])) {
                abort(response()->json(['message' => 'Choose a different MDA or a new department for a re-deployment.', 'errors' => ['to_ministry_id' => ['The officer is already in this MDA.']]], 422));
            }
            $data['from_ministry_id'] = $employee->ministry_id;
            $data['from_department_id'] = $employee->department_id;
            $data['requested_by'] = $request->user()->id;
            $data['status'] = 'Pending';
        }
        $data['reporting_deadline'] ??= Carbon::parse($data['effective_date'])->addDays((int) Setting::read('reporting_window_days'))->toDateString();

        return $data;
    }

    protected function afterSave(Model $record, Request $request, bool $created): void
    {
        if ($created) {
            $record->track('submitted', "{$record->type} request submitted", "Raised by {$request->user()->name} ({$request->user()->role_label}).");
        }
    }

    /** Move the officer to the new MDA and issue the deployment letter. */
    protected function onApproved(Model $record): void
    {
        $record->employee->update([
            'ministry_id' => $record->to_ministry_id,
            'department_id' => $record->to_department_id,
            'unit_id' => $record->to_unit_id,
            'employment_status' => $record->category === 'Secondment' ? 'Seconded' : 'Active',
            'date_of_present_appointment' => $record->effective_date,
        ]);
        $record->update(['letter_issued_at' => now()]);
    }

    protected function onDecided(Model $record, string $status, ?string $remarks): void
    {
        $who = request()->user();
        if ($status === 'Approved') {
            $record->track('approved', "{$record->type} approved", trim("Approved by {$who->name} ({$who->role_label}). ".($remarks ?? '')));
            $record->track('letter_issued', 'Deployment letter issued', 'QR-secured letter generated. Officer to report by '.$record->reporting_deadline?->format('j M Y').'.');
        } else {
            $record->track('rejected', "{$record->type} not approved", trim("Declined by {$who->name}. ".($remarks ?? '')));
        }
    }
}
