<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deployment;
use App\Models\Employee;
use App\Models\ReportingLog;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Reporting (assumption of duty) log. An officer reports at the receiving MDA;
 * the desk officer scans the QR on the deployment letter or ID card, or
 * verifies the officer's fingerprint, and the deployment becomes "Reported".
 */
class ReportingLogController extends Controller
{
    private const UUID = '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i';

    public function index(Request $request): JsonResponse
    {
        $q = ReportingLog::query()
            ->with([DeploymentController::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,name', 'employee.designation:id,name',
                'deployment:id,ref_no,type,from_ministry_id,to_ministry_id,effective_date,reporting_deadline,duty_station',
                'deployment.fromMinistry:id,acronym,name', 'ministry:id,name,acronym', 'verifier:id,name'])
            ->when($request->user()->hasRole('staff'), fn ($q) => $q->where('employee_id', $request->user()->employee_id ?? 0))
            ->when($request->filled('method'), fn ($q) => $q->where('method', $request->query('method')))
            ->when($request->filled('ministry_id'), fn ($q) => $q->where('ministry_id', $request->query('ministry_id')))
            ->when($request->filled('on_time'), fn ($q) => $q->where('on_time', $request->boolean('on_time')))
            ->when($request->filled('from'), fn ($q) => $q->whereDate('reported_at', '>=', $request->query('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('reported_at', '<=', $request->query('to')))
            ->when(trim((string) $request->query('search')), fn ($q, $t) => $q->where(fn ($w) => $w
                ->whereHas('employee', fn ($e) => $e->where('first_name', 'like', "%{$t}%")->orWhere('last_name', 'like', "%{$t}%")->orWhere('ippis_no', 'like', "%{$t}%"))
                ->orWhereHas('deployment', fn ($d) => $d->where('ref_no', 'like', "%{$t}%"))))
            ->latest('reported_at');

        return response()->json($q->paginate(min((int) $request->query('per_page', 15), 100)));
    }

    public function stats(): JsonResponse
    {
        $today = now()->toDateString();

        return response()->json([
            'today' => ReportingLog::whereDate('reported_at', $today)->count(),
            'this_month' => ReportingLog::where('reported_at', '>=', now()->startOfMonth())->count(),
            'on_time_pct' => round((float) ReportingLog::avg(DB::raw('on_time')) * 100, 1),
            'awaiting' => Deployment::where('status', 'Approved')->count(),
            'overdue' => Deployment::where('status', 'Approved')->whereDate('reporting_deadline', '<', $today)->count(),
            'by_method' => ReportingLog::selectRaw('method as label, count(*) as value')->groupBy('method')->get(),
        ]);
    }

    /**
     * Resolve a scanned QR payload (verification URL, raw token, deployment
     * reference, IPPIS or file number) to the officer and the deployment
     * awaiting their reporting.
     */
    public function resolve(Request $request): JsonResponse
    {
        $code = trim((string) $request->validate(['code' => 'required|string|max:500'])['code']);
        preg_match(self::UUID, $code, $m);
        $token = $m[0] ?? null;

        $deployment = $token ? Deployment::where('qr_token', $token)->first() : Deployment::where('ref_no', $code)->first();
        $employee = $deployment?->employee
            ?? ($token ? Employee::where('qr_token', $token)->first() : Employee::where('ippis_no', $code)->orWhere('file_no', $code)->first());

        if (! $employee) {
            return response()->json(['message' => 'This QR code is not a valid OHCSF deployment letter or officer ID card.'], 404);
        }
        $deployment ??= $employee->deployments()->where('status', 'Approved')->first();
        $employee->load(['ministry:id,name,acronym', 'gradeLevel:id,name', 'designation:id,name', 'biometric:id,employee_id,fingers,quality']);
        $employee->setVisible(['id', 'title', 'first_name', 'middle_name', 'last_name', 'full_name', 'file_no', 'ippis_no', 'gender', 'photo', 'photo_url',
            'enrollment_status', 'employment_status', 'ministry', 'gradeLevel', 'grade_level', 'designation', 'biometric', 'qr_token']);
        $deployment?->load(['fromMinistry:id,name,acronym', 'toMinistry:id,name,acronym', 'toDepartment:id,name', 'toState:id,name', 'reportingLog.verifier:id,name']);

        return response()->json([
            'source' => $deployment && $token === $deployment->qr_token ? 'letter' : 'id_card',
            'employee' => $employee,
            'deployment' => $deployment,
            'can_report' => $deployment?->status === 'Approved',
            'require_biometric' => Setting::read('require_biometric_for_reporting') === '1',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if (! $request->user()->hasRole('super_admin', 'hr_officer', 'director', 'permanent_secretary', 'hocsf')) {
            return response()->json(['message' => 'Only desk officers can log reporting.'], 403);
        }
        $data = $request->validate([
            'deployment_id' => 'required|exists:deployments,id',
            'method' => ['required', Rule::in(ReportingLog::METHODS)],
            'location' => 'nullable|string|max:255',
            'remarks' => 'nullable|string|max:1000',
            'reported_at' => 'nullable|date|before_or_equal:now',
        ]);
        $deployment = Deployment::findOrFail($data['deployment_id']);
        if ($deployment->status !== 'Approved') {
            return response()->json(['message' => $deployment->status === 'Reported'
                ? 'This officer has already reported for this deployment.'
                : "A {$deployment->status} deployment cannot be reported."], 422);
        }
        if ($data['method'] !== 'Biometric' && Setting::read('require_biometric_for_reporting') === '1') {
            return response()->json(['message' => 'Biometric verification is required to log reporting.'], 422);
        }

        $log = DB::transaction(function () use ($deployment, $data, $request) {
            $at = isset($data['reported_at']) ? \Illuminate\Support\Carbon::parse($data['reported_at']) : now();
            $log = ReportingLog::create([
                'deployment_id' => $deployment->id, 'employee_id' => $deployment->employee_id, 'ministry_id' => $deployment->to_ministry_id,
                'reported_at' => $at, 'method' => $data['method'],
                'on_time' => ! $deployment->reporting_deadline || $at->lte($deployment->reporting_deadline->endOfDay()),
                'location' => $data['location'] ?? $deployment->duty_station, 'remarks' => $data['remarks'] ?? null,
                'verified_by' => $request->user()->id,
            ]);
            $deployment->update(['status' => 'Reported', 'reported_at' => $at]);
            $deployment->track('reported', 'Officer reported for duty', "Verified by {$request->user()->name} via {$data['method']}".($log->on_time ? '.' : ' (after the reporting deadline).'));

            return $log;
        });

        return response()->json(['data' => $log->load('deployment:id,ref_no', 'verifier:id,name'), 'message' => 'Reporting logged successfully.'], 201);
    }
}
