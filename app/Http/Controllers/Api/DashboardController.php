<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Agency;
use App\Models\Circular;
use App\Models\Employee;
use App\Models\GradeLevel;
use App\Models\LeaveRequest;
use App\Models\Ministry;
use App\Models\Biometric;
use App\Models\Deployment;
use App\Models\RedeploymentRequest;
use App\Models\ReportingLog;
use App\Models\Promotion;
use App\Models\Training;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $today = now()->toDateString();

        $staff = Employee::query()
            ->with(['state.zone:id,name', 'gradeLevel:id,level,category', 'cadre:id,name'])
            ->get(['id', 'gender', 'date_of_birth', 'date_of_first_appointment', 'state_id', 'grade_level_id', 'cadre_id', 'ministry_id', 'employment_status']);

        $count = fn ($items) => collect($items)->map(fn ($v, $k) => ['label' => (string) $k, 'value' => $v])->values();

        $ageBands = $staff->groupBy(function ($e) {
            $a = $e->age;

            return match (true) {
                $a < 30 => 'Under 30', $a < 40 => '30 – 39', $a < 50 => '40 – 49', $a < 55 => '50 – 54', default => '55 +',
            };
        })->map->count()->sortKeys();

        $byMinistry = Ministry::withCount('employees')->orderByDesc('employees_count')->limit(8)->get(['id', 'name', 'acronym'])
            ->map(fn ($m) => ['label' => $m->acronym ?: $m->name, 'name' => $m->name, 'value' => $m->employees_count]);

        // Deployments vs re-deployments per month over the last 12 months.
        $start = now()->startOfMonth()->subMonths(11);
        $deps = Deployment::where('created_at', '>=', $start)->get(['created_at', 'type', 'status', 'reported_at']);
        $trend = collect(range(0, 11))->map(function ($i) use ($start, $deps) {
            $m = $start->copy()->addMonths($i);
            $inMonth = $deps->filter(fn ($d) => $d->created_at->isSameMonth($m));

            return [
                'label' => $m->format('M y'),
                'deployments' => $inMonth->where('type', 'Deployment')->count(),
                'redeployments' => $inMonth->where('type', 'Re-Deployment')->count(),
                'reported' => $deps->filter(fn ($d) => $d->reported_at && $d->reported_at->isSameMonth($m))->count(),
            ];
        });
        $yearStart = now()->startOfYear();
        $depStatus = Deployment::selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');

        $retiring = $staff->filter(fn ($e) => $e->retirement_date && $e->retirement_date >= $today && $e->retirement_date <= now()->addYear()->toDateString());

        return response()->json([
            'totals' => [
                'staff' => $staff->count(),
                'active' => $staff->where('employment_status', 'Active')->count(),
                'on_leave' => LeaveRequest::where('status', 'Approved')->where('start_date', '<=', $today)->where('end_date', '>=', $today)->count(),
                'ministries' => Ministry::count(),
                'agencies' => Agency::count(),
                'retiring_12m' => $retiring->count(),
                'trainings_running' => Training::where('status', 'Ongoing')->count(),
                'female_pct' => $staff->count() ? round($staff->where('gender', 'Female')->count() / $staff->count() * 100, 1) : 0,
                'biometric_pct' => $staff->count() ? round(Biometric::count() / $staff->count() * 100, 1) : 0,
                'enrolled' => Employee::whereIn('enrollment_status', ['Enrolled', 'Verified'])->count(),
                'deployments_ytd' => Deployment::where('type', 'Deployment')->where('created_at', '>=', $yearStart)->count(),
                'redeployments_ytd' => Deployment::where('type', 'Re-Deployment')->where('created_at', '>=', $yearStart)->count(),
                'awaiting_report' => (int) ($depStatus['Approved'] ?? 0),
                'overdue_report' => Deployment::where('status', 'Approved')->whereDate('reporting_deadline', '<', $today)->count(),
                'reported_today' => ReportingLog::whereDate('reported_at', $today)->count(),
                'on_time_pct' => round((float) ReportingLog::avg(DB::raw('on_time')) * 100, 1),
            ],
            'pending' => [
                'deployments' => Deployment::where('status', 'Pending')->count(),
                'requests' => RedeploymentRequest::where('status', 'Pending')->count(),
                'enrollment' => Employee::where('enrollment_status', 'Enrolled')->count(),
                'leave' => LeaveRequest::where('status', 'Pending')->count(),
                'promotions' => Promotion::where('status', 'Pending')->count(),
            ],
            'by_gender' => $count($staff->groupBy('gender')->map->count()),
            'by_zone' => $count($staff->groupBy(fn ($e) => $e->state?->zone?->name ?? 'Unknown')->map->count()->sortDesc()),
            'by_cadre' => $count($staff->groupBy(fn ($e) => $e->cadre?->name)->map->count()->sortDesc()->take(8)),
            'by_grade_category' => $count($staff->groupBy(fn ($e) => $e->gradeLevel?->category)->map->count()),
            'by_grade_level' => GradeLevel::orderBy('level')->pluck('level')->map(fn ($l) => [
                'label' => 'GL '.str_pad((string) $l, 2, '0', STR_PAD_LEFT),
                'value' => $staff->filter(fn ($e) => $e->gradeLevel?->level === $l)->count(),
            ]),
            'by_age' => $count($ageBands),
            'by_ministry' => $byMinistry,
            'deployment_trend' => $trend,
            'deployment_status' => $depStatus->map(fn ($v, $k) => ['label' => $k, 'value' => $v])->values(),
            'recent_deployments' => Deployment::with([DeploymentController::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,name', 'fromMinistry:id,acronym,name', 'toMinistry:id,acronym,name'])
                ->whereIn('status', ['Approved', 'Reported'])->latest('decided_at')->limit(6)->get(),
            'upcoming_retirements' => Employee::with(['ministry:id,acronym', 'designation:id,name', 'gradeLevel:id,name'])
                ->whereIn('id', $retiring->sortBy('retirement_date')->take(6)->pluck('id'))
                ->get()->sortBy('retirement_date')->values(),
            'recent_activity' => ActivityLog::with('user:id,name,role')->latest()->limit(8)->get(),
            'circulars' => Circular::orderByDesc('published_at')->limit(4)->get(['id', 'ref_no', 'title', 'category', 'priority', 'published_at']),
            'leave_by_type' => LeaveRequest::join('leave_types', 'leave_types.id', '=', 'leave_requests.leave_type_id')
                ->where('leave_requests.status', 'Approved')->whereYear('leave_requests.start_date', now()->year)
                ->groupBy('leave_types.name', 'leave_types.color')
                ->get([DB::raw('leave_types.name as label'), DB::raw('leave_types.color as color'), DB::raw('count(*) as value')]),
        ]);
    }
}
