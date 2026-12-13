<?php

namespace App\Http\Controllers\Api;

use App\Models\Employee;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EmployeeController extends CrudController
{
    protected string $model = Employee::class;

    protected array $with = [
        'ministry:id,name,acronym', 'department:id,name', 'designation:id,name',
        'gradeLevel:id,level,name', 'cadre:id,name', 'state:id,name,geopolitical_zone_id',
        'biometric:id,employee_id,quality,captured_at,verifications,last_verified_at,fingers',
    ];

    protected array $showWith = [
        'ministry', 'department', 'unit', 'designation', 'gradeLevel', 'cadre', 'state.zone', 'lga',
        'deployments.toMinistry:id,name,acronym', 'deployments.fromMinistry:id,name,acronym', 'deployments.toDepartment:id,name',
        'deployments.toState:id,name', 'deployments.reportingLog', 'redeploymentRequests.preferredMinistry:id,name,acronym',
        'biometric.capturer:id,name', 'enroller:id,name',
        'leaveRequests.leaveType', 'trainings.training', 'promotions.fromGradeLevel', 'promotions.toGradeLevel',
        'appraisals.appraiser:id,first_name,last_name',
    ];

    protected array $searchable = ['first_name', 'last_name', 'middle_name', 'file_no', 'ippis_no', 'email', 'phone'];

    protected array $filterable = ['ministry_id', 'department_id', 'unit_id', 'cadre_id', 'grade_level_id', 'designation_id', 'gender', 'state_id', 'employment_status', 'marital_status', 'enrollment_status'];

    protected array $sortable = ['id', 'first_name', 'last_name', 'ippis_no', 'file_no', 'ministry_id', 'enrolled_at', 'date_of_birth', 'date_of_first_appointment', 'grade_level_id', 'created_at'];

    protected string $defaultSort = 'last_name';

    protected function scopeIndex(Builder $query, Request $request): void
    {
        // Staff (self-service) users may only see their own record.
        if ($request->user()?->hasRole('staff')) {
            $query->whereKey($request->user()->employee_id ?? 0);
        }
        if ($request->filled('zone_id')) {
            $query->whereHas('state', fn (Builder $q) => $q->where('geopolitical_zone_id', $request->query('zone_id')));
        }
        if ($request->filled('has_biometric')) {
            $request->boolean('has_biometric') ? $query->has('biometric') : $query->doesntHave('biometric');
        }
        if ($request->filled('grade_category')) {
            $query->whereHas('gradeLevel', fn (Builder $q) => $q->where('category', $request->query('grade_category')));
        }
    }

    protected function rules(Request $request, ?Model $record = null): array
    {
        $id = $record?->id;

        return [
            'file_no' => ['required', 'string', 'max:50', Rule::unique('employees')->ignore($id)],
            'ippis_no' => ['required', 'string', 'max:20', Rule::unique('employees')->ignore($id)],
            'title' => 'required|string|max:20',
            'first_name' => 'required|string|max:100',
            'middle_name' => 'nullable|string|max:100',
            'last_name' => 'required|string|max:100',
            'gender' => 'required|in:Male,Female',
            'date_of_birth' => 'required|date|before:-18 years',
            'marital_status' => 'required|in:Single,Married,Divorced,Widowed',
            'religion' => 'nullable|string|max:30',
            'phone' => ['required', 'regex:/^0[789][01]\d{8}$/'],
            'email' => ['required', 'email', Rule::unique('employees')->ignore($id)],
            'nin' => ['required', 'digits:11', Rule::unique('employees')->ignore($id)],
            'bvn' => 'nullable|digits:11',
            'residential_address' => 'nullable|string|max:500',
            'permanent_address' => 'nullable|string|max:500',
            'state_id' => 'required|exists:states,id',
            'lga_id' => ['required', Rule::exists('lgas', 'id')->where('state_id', $request->input('state_id'))],
            'ministry_id' => 'required|exists:ministries,id',
            'department_id' => ['nullable', Rule::exists('departments', 'id')->where('ministry_id', $request->input('ministry_id'))],
            'unit_id' => ['nullable', Rule::exists('units', 'id')->where('department_id', $request->input('department_id'))],
            'cadre_id' => 'required|exists:cadres,id',
            'designation_id' => 'required|exists:designations,id',
            'grade_level_id' => 'required|exists:grade_levels,id',
            'step' => 'required|integer|min:1|max:15',
            'date_of_first_appointment' => 'required|date|after:date_of_birth',
            'date_of_present_appointment' => 'nullable|date|after_or_equal:date_of_first_appointment',
            'date_of_confirmation' => 'nullable|date',
            'highest_qualification' => 'nullable|string|max:100',
            'qualifications' => 'nullable|array',
            'employment_status' => 'required|in:Active,On Leave,Suspended,Seconded,Retired',
            'bank_name' => 'nullable|string|max:100',
            'next_of_kin_name' => 'nullable|string|max:150',
            'next_of_kin_relationship' => 'nullable|string|max:50',
            'next_of_kin_phone' => 'nullable|string|max:20',
        ];
    }

    public function show(int $id): JsonResponse
    {
        $user = request()->user();
        if ($user?->hasRole('staff') && (int) $user->employee_id !== $id) {
            return response()->json(['message' => 'You can only view your own record.'], 403);
        }

        return parent::show($id);
    }

    protected function afterSave(Model $record, Request $request, bool $created): void
    {
        if ($created) {
            $record->update(['enrolled_by' => $request->user()->id, 'enrolled_at' => now(), 'enrollment_status' => 'Pending']);
        }
    }

    public function uploadPhoto(Request $request, int $id): JsonResponse
    {
        $this->authorizeWrite($request);
        $request->validate(['photo' => 'required|image|max:2048']);
        $employee = Employee::findOrFail($id);
        $path = $request->file('photo')->store('staff-photos', 'public');
        $employee->update(['photo' => 'storage/'.$path]);

        return response()->json(['data' => $employee->fresh(), 'message' => 'Passport photograph updated.']);
    }

    /** Nominal roll export (CSV) honouring the same filters as the staff list. */
    public function export(Request $request): StreamedResponse
    {
        $request->merge(['all' => 0]);
        $query = Employee::query()->with($this->with);
        foreach ($this->filterable as $col) {
            if ($request->filled($col)) {
                $query->where($col, $request->query($col));
            }
        }
        $this->scopeIndex($query, $request);

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['File No', 'IPPIS No', 'Name', 'Gender', 'Date of Birth', 'State', 'MDA', 'Department', 'Cadre', 'Designation', 'Grade Level', 'Step', 'First Appointment', 'Retirement Date', 'Status', 'Phone', 'Email']);
            $query->orderBy('last_name')->chunk(500, function ($rows) use ($out) {
                foreach ($rows as $e) {
                    fputcsv($out, [
                        $e->file_no, $e->ippis_no, "{$e->title} {$e->full_name}", $e->gender, $e->date_of_birth?->toDateString(),
                        $e->state?->name, $e->ministry?->name, $e->department?->name, $e->cadre?->name, $e->designation?->name,
                        $e->gradeLevel?->name, $e->step, $e->date_of_first_appointment?->toDateString(), $e->retirement_date,
                        $e->employment_status, $e->phone, $e->email,
                    ]);
                }
            });
            fclose($out);
        }, 'nominal-roll-'.now()->format('Ymd').'.csv', ['Content-Type' => 'text/csv']);
    }
}
