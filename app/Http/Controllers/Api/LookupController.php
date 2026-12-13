<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cadre;
use App\Models\Department;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\GeopoliticalZone;
use App\Models\GradeLevel;
use App\Models\LeaveType;
use App\Models\Lga;
use App\Models\Ministry;
use App\Models\State;
use App\Models\Unit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/** Small reference lists used to populate dropdowns. */
class LookupController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Cache::remember('lookups.v2', 600, fn () => [
            'zones' => GeopoliticalZone::orderBy('name')->get(['id', 'name', 'code']),
            'states' => State::orderBy('name')->get(['id', 'name', 'capital', 'geopolitical_zone_id']),
            'ministries' => Ministry::orderBy('name')->get(['id', 'name', 'acronym']),
            'cadres' => Cadre::orderBy('name')->get(['id', 'name', 'code']),
            'grade_levels' => GradeLevel::orderBy('level')->get(['id', 'level', 'name', 'category']),
            'designations' => Designation::orderBy('grade_level', 'desc')->get(['id', 'name', 'cadre_id', 'grade_level']),
            'leave_types' => LeaveType::orderBy('name')->get(['id', 'name', 'days_allowed', 'color']),
            'employment_statuses' => ['Active', 'On Leave', 'Suspended', 'Seconded', 'Retired'],
            'deployment_types' => \App\Models\Deployment::TYPES,
            'deployment_categories' => \App\Models\Deployment::CATEGORIES,
            'request_reasons' => \App\Models\RedeploymentRequest::REASONS,
            'reporting_methods' => \App\Models\ReportingLog::METHODS,
            'fingers' => \App\Models\Biometric::FINGERS,
            'titles' => ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr', 'Engr', 'Barr', 'Arc', 'Pharm', 'Alhaji', 'Hajiya', 'Prof'],
        ]));
    }

    public function lgas(Request $request): JsonResponse
    {
        return response()->json(['data' => Lga::where('state_id', $request->query('state_id'))->orderBy('name')->get(['id', 'name'])]);
    }

    public function departments(Request $request): JsonResponse
    {
        return response()->json(['data' => Department::where('ministry_id', $request->query('ministry_id'))->orderBy('name')->get(['id', 'name'])]);
    }

    public function units(Request $request): JsonResponse
    {
        return response()->json(['data' => Unit::where('department_id', $request->query('department_id'))->orderBy('name')->get(['id', 'name'])]);
    }

    /** Officer autocomplete: name, file number or IPPIS number. */
    public function employees(Request $request): JsonResponse
    {
        $term = trim((string) $request->query('search'));
        $rows = Employee::query()
            ->with(['ministry:id,acronym', 'gradeLevel:id,name'])
            ->when($term, fn ($q) => $q->where(fn ($w) => $w
                ->where('first_name', 'like', "%{$term}%")->orWhere('last_name', 'like', "%{$term}%")
                ->orWhere('file_no', 'like', "%{$term}%")->orWhere('ippis_no', 'like', "%{$term}%")))
            ->orderBy('last_name')->limit(15)
            ->get(['id', 'title', 'first_name', 'middle_name', 'last_name', 'file_no', 'gender', 'ministry_id', 'grade_level_id', 'department_id', 'photo', 'date_of_birth', 'date_of_first_appointment', 'ippis_no', 'state_id']);

        return response()->json(['data' => $rows]);
    }
}
