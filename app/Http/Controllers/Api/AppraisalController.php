<?php

namespace App\Http\Controllers\Api;

use App\Models\Appraisal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Annual Performance Evaluation Report (APER). */
class AppraisalController extends CrudController
{
    public const CRITERIA = ['job_knowledge', 'quality_of_work', 'punctuality', 'initiative', 'communication', 'leadership'];

    protected string $model = Appraisal::class;

    protected array $with = [
        'employee:id,title,first_name,middle_name,last_name,file_no,gender,ministry_id,grade_level_id,photo,date_of_birth,date_of_first_appointment',
        'employee.ministry:id,acronym,name', 'employee.gradeLevel:id,name', 'appraiser:id,title,first_name,last_name',
    ];

    protected array $searchable = ['employee.first_name', 'employee.last_name', 'employee.file_no'];

    protected array $filterable = ['year', 'rating', 'status', 'employee_id'];

    protected array $sortable = ['id', 'year', 'total_score', 'created_at'];

    protected string $defaultSort = '-total_score';

    protected array $writeRoles = ['super_admin', 'hr_officer', 'director', 'permanent_secretary'];

    protected function rules(Request $request, ?Model $record = null): array
    {
        $rules = [
            'employee_id' => ['required', 'exists:employees,id', Rule::unique('appraisals')->where('year', $request->input('year'))->ignore($record?->id)],
            'appraiser_id' => 'nullable|different:employee_id|exists:employees,id',
            'year' => 'required|integer|min:2000|max:2100',
            'comments' => 'nullable|string|max:2000',
            'status' => 'nullable|in:Draft,Submitted,Countersigned',
        ];
        foreach (self::CRITERIA as $c) {
            $rules[$c] = 'required|integer|min:1|max:5';
        }

        return $rules;
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        $sum = array_sum(array_map(fn ($c) => (int) $data[$c], self::CRITERIA));
        $data['total_score'] = (int) round($sum / (count(self::CRITERIA) * 5) * 100);
        $data['rating'] = self::rating($data['total_score']);
        $data['status'] ??= 'Submitted';

        return $data;
    }

    public static function rating(int $score): string
    {
        return match (true) {
            $score >= 90 => 'Outstanding',
            $score >= 80 => 'Excellent',
            $score >= 70 => 'Very Good',
            $score >= 60 => 'Good',
            $score >= 50 => 'Fair',
            default => 'Poor',
        };
    }
}
