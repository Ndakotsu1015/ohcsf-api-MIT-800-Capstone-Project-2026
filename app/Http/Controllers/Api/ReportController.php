<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deployment;
use App\Models\Employee;
use App\Models\Ministry;
use App\Models\RedeploymentRequest;
use App\Models\ReportingLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Management reports for the deployment system, with CSV exports. */
class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        [$from, $to] = $this->range($request);
        $ministry = $request->query('ministry_id');

        $deps = Deployment::query()->whereBetween('created_at', [$from, $to])
            ->when($ministry, fn (Builder $q) => $q->where(fn ($w) => $w->where('to_ministry_id', $ministry)->orWhere('from_ministry_id', $ministry)))
            ->get(['id', 'type', 'category', 'status', 'from_ministry_id', 'to_ministry_id', 'to_state_id', 'created_at', 'decided_at', 'letter_issued_at', 'reported_at', 'reporting_deadline']);
        $requests = RedeploymentRequest::query()->whereBetween('created_at', [$from, $to])
            ->when($ministry, fn (Builder $q) => $q->where(fn ($w) => $w->where('current_ministry_id', $ministry)->orWhere('preferred_ministry_id', $ministry)))
            ->get(['id', 'status', 'reason_category', 'created_at', 'decided_at']);
        $logs = ReportingLog::query()->whereBetween('reported_at', [$from, $to])->when($ministry, fn ($q) => $q->where('ministry_id', $ministry))->get(['id', 'on_time', 'method']);

        $decided = $deps->filter(fn ($d) => $d->decided_at);
        $reported = $deps->filter(fn ($d) => $d->reported_at && $d->letter_issued_at);
        $names = Ministry::pluck('acronym', 'id')->map(fn ($a, $id) => $a ?: "MDA {$id}");
        $moved = $deps->whereIn('status', ['Approved', 'Reported']);

        // Month buckets across the range (max 24).
        $months = collect();
        for ($m = $from->copy()->startOfMonth(); $m <= $to && $months->count() < 24; $m->addMonth()) {
            $months->push($m->copy());
        }

        $flow = $names->map(fn ($n, $id) => [
            'label' => $n,
            'inflow' => $moved->where('to_ministry_id', $id)->count(),
            'outflow' => $moved->where('from_ministry_id', $id)->count(),
        ])->filter(fn ($r) => $r['inflow'] + $r['outflow'] > 0)->sortByDesc(fn ($r) => $r['inflow'] + $r['outflow'])->take(10)->values();

        $states = \App\Models\State::pluck('name', 'id');

        $coverage = Ministry::withCount(['employees', 'employees as biometrics_count' => fn ($q) => $q->has('biometric')])
            ->orderByDesc('employees_count')->limit(10)->get(['id', 'acronym', 'name'])
            ->map(fn ($m) => ['label' => $m->acronym ?: $m->name, 'staff' => $m->employees_count, 'captured' => $m->biometrics_count,
                'pct' => $m->employees_count ? round($m->biometrics_count / $m->employees_count * 100) : 0]);

        return response()->json([
            'range' => ['from' => $from->toDateString(), 'to' => $to->toDateString()],
            'totals' => [
                'deployments' => $deps->where('type', 'Deployment')->count(),
                'redeployments' => $deps->where('type', 'Re-Deployment')->count(),
                'requests' => $requests->count(),
                'approved' => $moved->count(),
                'rejected' => $deps->where('status', 'Rejected')->count() + $requests->where('status', 'Rejected')->count(),
                'pending' => $deps->where('status', 'Pending')->count() + $requests->where('status', 'Pending')->count(),
                'reported' => $deps->where('status', 'Reported')->count(),
                'on_time_pct' => $logs->count() ? round($logs->where('on_time', true)->count() / $logs->count() * 100, 1) : 0,
                'avg_days_to_decide' => round((float) $decided->avg(fn ($d) => $d->created_at->diffInHours($d->decided_at) / 24), 1),
                'avg_days_to_report' => round((float) $reported->avg(fn ($d) => $d->letter_issued_at->diffInHours($d->reported_at) / 24), 1),
                'approval_rate' => $decided->count() ? round($moved->count() / $decided->count() * 100, 1) : 0,
            ],
            'monthly' => $months->map(fn (Carbon $m) => [
                'label' => $m->format('M y'),
                'deployments' => $deps->where('type', 'Deployment')->filter(fn ($d) => $d->created_at->isSameMonth($m))->count(),
                'redeployments' => $deps->where('type', 'Re-Deployment')->filter(fn ($d) => $d->created_at->isSameMonth($m))->count(),
                'requests' => $requests->filter(fn ($r) => $r->created_at->isSameMonth($m))->count(),
            ])->values(),
            'flow' => $flow,
            'by_category' => $deps->groupBy('category')->map(fn ($g, $k) => ['label' => $k, 'value' => $g->count()])->sortByDesc('value')->values(),
            'by_state' => $moved->groupBy('to_state_id')->map(fn ($g, $k) => ['label' => $states[$k] ?? 'Unspecified', 'value' => $g->count()])->sortByDesc('value')->take(12)->values(),
            'by_status' => $deps->groupBy('status')->map(fn ($g, $k) => ['label' => $k, 'value' => $g->count()])->values(),
            'request_reasons' => $requests->groupBy('reason_category')->map(fn ($g, $k) => ['label' => $k, 'value' => $g->count()])->sortByDesc('value')->values(),
            'reporting' => [
                'on_time' => $logs->where('on_time', true)->count(),
                'late' => $logs->where('on_time', false)->count(),
                'awaiting' => $deps->where('status', 'Approved')->filter(fn ($d) => ! $d->reporting_deadline || $d->reporting_deadline->gte(now()->startOfDay()))->count(),
                'overdue' => $deps->where('status', 'Approved')->filter(fn ($d) => $d->reporting_deadline && $d->reporting_deadline->lt(now()->startOfDay()))->count(),
                'by_method' => $logs->groupBy('method')->map(fn ($g, $k) => ['label' => $k, 'value' => $g->count()])->values(),
            ],
            'coverage' => $coverage,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $dataset = $request->validate(['dataset' => 'required|in:deployments,requests,reporting,enrollment'])['dataset'];
        [$from, $to] = $this->range($request);
        $ministry = $request->query('ministry_id');
        $name = fn ($e) => $e ? trim("{$e->title} {$e->full_name}") : '';

        [$headers, $query, $row] = match ($dataset) {
            'deployments' => [
                ['Reference', 'Type', 'Category', 'IPPIS No', 'File No', 'Officer', 'From MDA', 'To MDA', 'Duty Station', 'State', 'Effective Date', 'Reporting Deadline', 'Status', 'Decided', 'Reported'],
                Deployment::with(['employee', 'fromMinistry', 'toMinistry', 'toState'])->whereBetween('created_at', [$from, $to])
                    ->when($ministry, fn ($q) => $q->where(fn ($w) => $w->where('to_ministry_id', $ministry)->orWhere('from_ministry_id', $ministry)))->orderBy('id'),
                fn ($d) => [$d->ref_no, $d->type, $d->category, $d->employee?->ippis_no, $d->employee?->file_no, $name($d->employee), $d->fromMinistry?->name, $d->toMinistry?->name, $d->duty_station, $d->toState?->name,
                    $d->effective_date?->toDateString(), $d->reporting_deadline?->toDateString(), $d->status, $d->decided_at?->toDateString(), $d->reported_at?->toDateString()],
            ],
            'requests' => [
                ['Reference', 'IPPIS No', 'Officer', 'Current MDA', 'Preferred MDA', 'Preferred State', 'Reason', 'Status', 'Submitted', 'Decided'],
                RedeploymentRequest::with(['employee', 'currentMinistry', 'preferredMinistry', 'preferredState'])->whereBetween('created_at', [$from, $to])
                    ->when($ministry, fn ($q) => $q->where('current_ministry_id', $ministry))->orderBy('id'),
                fn ($r) => [$r->ref_no, $r->employee?->ippis_no, $name($r->employee), $r->currentMinistry?->name, $r->preferredMinistry?->name, $r->preferredState?->name, $r->reason_category, $r->status, $r->created_at->toDateString(), $r->decided_at?->toDateString()],
            ],
            'reporting' => [
                ['Deployment Ref', 'IPPIS No', 'Officer', 'MDA', 'Reported At', 'Method', 'On Time', 'Location', 'Verified By'],
                ReportingLog::with(['employee', 'deployment', 'ministry', 'verifier'])->whereBetween('reported_at', [$from, $to])
                    ->when($ministry, fn ($q) => $q->where('ministry_id', $ministry))->orderBy('reported_at'),
                fn ($l) => [$l->deployment?->ref_no, $l->employee?->ippis_no, $name($l->employee), $l->ministry?->name, $l->reported_at->format('Y-m-d H:i'), $l->method, $l->on_time ? 'Yes' : 'No', $l->location, $l->verifier?->name],
            ],
            'enrollment' => [
                ['IPPIS No', 'File No', 'Officer', 'MDA', 'Enrollment Status', 'Enrolled At', 'Biometrics', 'Fingers', 'Quality', 'Verified At'],
                Employee::with(['ministry', 'biometric'])->when($ministry, fn ($q) => $q->where('ministry_id', $ministry))->orderBy('last_name'),
                fn ($e) => [$e->ippis_no, $e->file_no, $name($e), $e->ministry?->name, $e->enrollment_status, $e->enrolled_at?->toDateString(), $e->biometric ? 'Captured' : 'Not captured',
                    $e->biometric ? count($e->biometric->fingers) : 0, $e->biometric?->quality, $e->verified_at?->toDateString()],
            ],
        };

        return response()->streamDownload(function () use ($headers, $query, $row) {
            $out = fopen('php://output', 'w');
            fputcsv($out, $headers);
            $query->chunk(500, function ($rows) use ($out, $row) {
                foreach ($rows as $r) {
                    fputcsv($out, $row($r));
                }
            });
            fclose($out);
        }, "ohcsf-{$dataset}-".now()->format('Ymd').'.csv', ['Content-Type' => 'text/csv']);
    }

    /** @return array{Carbon, Carbon} */
    private function range(Request $request): array
    {
        $from = $request->filled('from') ? Carbon::parse($request->query('from'))->startOfDay() : now()->subMonths(11)->startOfMonth();
        $to = $request->filled('to') ? Carbon::parse($request->query('to'))->endOfDay() : now()->endOfDay();

        return [$from, $to];
    }
}
