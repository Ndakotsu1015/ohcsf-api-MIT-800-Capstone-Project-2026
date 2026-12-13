<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deployment;
use App\Models\RedeploymentRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

/**
 * Tracker / Status: one queue across deployments, re-deployments and
 * re-deployment requests, filtered by status (Approved, Pending, Rejected).
 */
class TrackerController extends Controller
{
    private const EMP = 'employee:id,title,first_name,middle_name,last_name,file_no,ippis_no,gender,photo,grade_level_id,date_of_birth,date_of_first_appointment';

    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status', 'Pending');
        $statuses = $status === 'Approved' ? ['Approved', 'Reported'] : [$status];
        $kind = $request->query('kind', 'all');
        $term = trim((string) $request->query('search'));
        $user = $request->user();

        $rows = collect();
        if ($kind === 'all' || $kind === 'deployment' || $kind === 'redeployment') {
            $q = Deployment::query()->with([self::EMP, 'employee.gradeLevel:id,name', 'fromMinistry:id,acronym,name', 'toMinistry:id,acronym,name', 'approver:id,name'])
                ->whereIn('status', $statuses)
                ->when($kind === 'deployment', fn ($q) => $q->where('type', 'Deployment'))
                ->when($kind === 'redeployment', fn ($q) => $q->where('type', 'Re-Deployment'));
            $this->scope($q, $user, $term);
            $rows = $rows->merge($q->latest()->limit(500)->get()->map(fn (Deployment $d) => [
                'kind' => $d->type === 'Deployment' ? 'deployment' : 'redeployment', 'id' => $d->id, 'ref_no' => $d->ref_no,
                'label' => $d->type, 'category' => $d->category, 'employee' => $d->employee,
                'from' => $d->fromMinistry?->acronym ?: $d->fromMinistry?->name, 'to' => $d->toMinistry?->acronym ?: $d->toMinistry?->name,
                'to_name' => $d->toMinistry?->name, 'status' => $d->status, 'created_at' => $d->created_at,
                'decided_at' => $d->decided_at, 'approver' => $d->approver?->name, 'remarks' => $d->remarks,
                'age_days' => (int) $d->created_at->diffInDays(now()),
            ]));
        }
        if ($kind === 'all' || $kind === 'request') {
            $q = RedeploymentRequest::query()->with([self::EMP, 'employee.gradeLevel:id,name', 'currentMinistry:id,acronym,name', 'preferredMinistry:id,acronym,name', 'approver:id,name'])
                ->whereIn('status', $statuses);
            $this->scope($q, $user, $term);
            $rows = $rows->merge($q->latest()->limit(500)->get()->map(fn (RedeploymentRequest $r) => [
                'kind' => 'request', 'id' => $r->id, 'ref_no' => $r->ref_no, 'label' => 'Re-Deployment Request',
                'category' => $r->reason_category, 'employee' => $r->employee,
                'from' => $r->currentMinistry?->acronym ?: $r->currentMinistry?->name, 'to' => $r->preferredMinistry?->acronym ?: $r->preferredMinistry?->name,
                'to_name' => $r->preferredMinistry?->name, 'status' => $r->status, 'created_at' => $r->created_at,
                'decided_at' => $r->decided_at, 'approver' => $r->approver?->name, 'remarks' => $r->remarks,
                'age_days' => (int) $r->created_at->diffInDays(now()),
            ]));
        }

        $sorted = $rows->sortByDesc(fn ($r) => $status === 'Pending' ? -$r['created_at']->timestamp : ($r['decided_at'] ?? $r['created_at'])->timestamp)->values();

        return response()->json(array_merge($this->paginate($sorted, $request)->toArray(), [
            'counts' => $this->counts($user),
        ]));
    }

    /** Full timeline for a reference number (OHCSF/DEP/..., OHCSF/RDP/..., OHCSF/RRQ/...). */
    public function lookup(Request $request): JsonResponse
    {
        $ref = strtoupper(trim((string) $request->validate(['ref' => 'required|string|max:60'])['ref']));
        $record = str_contains($ref, '/RRQ/')
            ? RedeploymentRequest::with([self::EMP, 'preferredMinistry:id,name,acronym', 'currentMinistry:id,name,acronym', 'events.user:id,name,role', 'deployment:id,ref_no,status'])->where('ref_no', $ref)->first()
            : Deployment::with([self::EMP, 'fromMinistry:id,name,acronym', 'toMinistry:id,name,acronym', 'events.user:id,name,role'])->where('ref_no', $ref)->first();
        if (! $record) {
            return response()->json(['message' => "No record found for {$ref}."], 404);
        }
        $user = $request->user();
        if ($user->hasRole('staff') && $record->employee_id !== $user->employee_id) {
            return response()->json(['message' => 'You can only track your own records.'], 403);
        }

        return response()->json(['data' => $record, 'kind' => $record instanceof Deployment ? 'deployment' : 'request']);
    }

    private function scope($q, $user, string $term): void
    {
        if ($user->hasRole('staff')) {
            $q->where('employee_id', $user->employee_id ?? 0);
        }
        if ($term !== '') {
            $q->where(fn ($w) => $w->where('ref_no', 'like', "%{$term}%")->orWhereHas('employee', fn ($e) => $e
                ->where('first_name', 'like', "%{$term}%")->orWhere('last_name', 'like', "%{$term}%")->orWhere('ippis_no', 'like', "%{$term}%")));
        }
    }

    private function counts($user): array
    {
        $own = fn ($q) => $user->hasRole('staff') ? $q->where('employee_id', $user->employee_id ?? 0) : $q;
        $d = $own(Deployment::query())->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');
        $r = $own(RedeploymentRequest::query())->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');

        return [
            'Approved' => ($d['Approved'] ?? 0) + ($d['Reported'] ?? 0) + ($r['Approved'] ?? 0),
            'Pending' => ($d['Pending'] ?? 0) + ($r['Pending'] ?? 0),
            'Rejected' => ($d['Rejected'] ?? 0) + ($r['Rejected'] ?? 0),
        ];
    }

    private function paginate(Collection $items, Request $request): LengthAwarePaginator
    {
        $per = min((int) $request->query('per_page', 15), 100);
        $page = max((int) $request->query('page', 1), 1);

        return new LengthAwarePaginator($items->forPage($page, $per)->values(), $items->count(), $per, $page);
    }
}
