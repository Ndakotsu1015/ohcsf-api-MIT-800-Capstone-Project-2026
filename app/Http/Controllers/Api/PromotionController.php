<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\HandlesApproval;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\GradeLevel;
use App\Models\Promotion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PromotionController extends CrudController
{
    use HandlesApproval;

    protected string $model = Promotion::class;

    protected array $with = [
        'employee:id,title,first_name,middle_name,last_name,file_no,gender,ministry_id,cadre_id,photo,date_of_birth,date_of_first_appointment,date_of_present_appointment',
        'employee.ministry:id,acronym,name', 'fromGradeLevel:id,level,name', 'toGradeLevel:id,level,name', 'toDesignation:id,name', 'approver:id,name',
    ];

    protected array $searchable = ['employee.first_name', 'employee.last_name', 'employee.file_no'];

    protected array $filterable = ['status', 'year', 'employee_id', 'to_grade_level_id'];

    protected array $sortable = ['id', 'year', 'exam_score', 'aper_score', 'created_at'];

    protected string $defaultSort = '-created_at';

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'employee_id' => 'required|exists:employees,id',
            'year' => 'required|integer|min:2000|max:2100',
            'to_grade_level_id' => 'required|exists:grade_levels,id',
            'to_designation_id' => 'nullable|exists:designations,id',
            'exam_score' => 'nullable|integer|min:0|max:100',
            'aper_score' => 'nullable|integer|min:0|max:100',
            'effective_date' => 'nullable|date',
            'remarks' => 'nullable|string|max:1000',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        if (! $record) {
            $data['from_grade_level_id'] = Employee::findOrFail($data['employee_id'])->grade_level_id;
            $data['status'] = 'Pending';
        }

        return $data;
    }

    protected function onApproved(Model $record): void
    {
        $record->employee->update(array_filter([
            'grade_level_id' => $record->to_grade_level_id,
            'designation_id' => $record->to_designation_id,
            'step' => 1,
            'date_of_present_appointment' => $record->effective_date ?? now()->toDateString(),
        ]));
    }

    /**
     * Officers due for promotion under the Public Service Rules:
     * 2 years on GL 01–06, 3 years on GL 07–14, 4 years on GL 15–16 since present appointment.
     */
    public function eligible(Request $request): JsonResponse
    {
        $levels = GradeLevel::pluck('level', 'id');
        $pending = Promotion::where('status', 'Pending')->pluck('employee_id')->all();

        $rows = Employee::query()
            ->with(['ministry:id,acronym', 'gradeLevel:id,level,name', 'designation:id,name', 'cadre:id,name'])
            ->where('employment_status', 'Active')
            ->whereNotIn('id', $pending)
            ->get()
            ->filter(function (Employee $e) use ($levels) {
                $gl = $levels[$e->grade_level_id] ?? 17;
                if ($gl >= 17) {
                    return false;
                }
                $years = $gl <= 6 ? 2 : ($gl <= 14 ? 3 : 4);
                $since = $e->date_of_present_appointment ?? $e->date_of_first_appointment;

                return $since && $since->copy()->addYears($years)->isPast();
            })
            ->sortBy(fn ($e) => $e->date_of_present_appointment ?? $e->date_of_first_appointment)
            ->values();

        if ($request->filled('ministry_id')) {
            $rows = $rows->where('ministry_id', (int) $request->query('ministry_id'))->values();
        }

        return response()->json(['data' => $rows->take((int) $request->query('limit', 100))->values(), 'total' => $rows->count()]);
    }

    /** Suggested next designation for the officer's cadre at the next grade level. */
    public static function nextDesignation(Employee $e, int $nextLevel): ?int
    {
        return Designation::where('cadre_id', $e->cadre_id)->where('grade_level', $nextLevel)->value('id');
    }
}
