<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\HandlesApproval;
use App\Models\Deployment;
use App\Models\RedeploymentRequest;
use App\Models\Setting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Re-deployment requests raised by an officer (self-service) or by HR on
 * their behalf. Approving one creates an approved Re-Deployment with a letter.
 */
class RedeploymentRequestController extends CrudController
{
    use HandlesApproval;

    protected string $model = RedeploymentRequest::class;

    protected array $with = [
        DeploymentController::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,level,name', 'employee.designation:id,name',
        'currentMinistry:id,name,acronym', 'preferredMinistry:id,name,acronym', 'preferredState:id,name',
        'deployment:id,ref_no,status,to_ministry_id',
    ];

    protected array $showWith = [
        DeploymentController::EMPLOYEE_COLUMNS, 'employee.gradeLevel:id,level,name', 'employee.designation:id,name',
        'currentMinistry:id,name,acronym', 'preferredMinistry:id,name,acronym', 'preferredState:id,name',
        'submitter:id,name,role', 'approver:id,name,role', 'events.user:id,name,role',
        'deployment.toMinistry:id,name,acronym', 'deployment.toState:id,name',
    ];

    protected array $searchable = ['ref_no', 'reason', 'employee.first_name', 'employee.last_name', 'employee.ippis_no', 'employee.file_no'];

    protected array $filterable = ['status', 'reason_category', 'preferred_ministry_id', 'current_ministry_id', 'employee_id'];

    protected array $sortable = ['id', 'ref_no', 'created_at', 'status', 'decided_at'];

    protected string $defaultSort = '-created_at';

    /** Any signed-in user may raise a request (staff only for themselves). */
    protected array $writeRoles = [];

    protected function scopeIndex(Builder $query, Request $request): void
    {
        if ($request->user()?->hasRole('staff')) {
            $query->where('employee_id', $request->user()->employee_id ?? 0);
        }
    }

    public function show(int $id): JsonResponse
    {
        $record = RedeploymentRequest::with($this->showWith)->findOrFail($id);
        $user = request()->user();
        if ($user->hasRole('staff') && $record->employee_id !== $user->employee_id) {
            return response()->json(['message' => 'You can only view your own requests.'], 403);
        }

        return response()->json(['data' => $record]);
    }

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'employee_id' => 'required|exists:employees,id',
            'preferred_ministry_id' => 'required|exists:ministries,id',
            'preferred_state_id' => 'required|exists:states,id',
            'reason_category' => ['required', Rule::in(RedeploymentRequest::REASONS)],
            'reason' => 'required|string|min:20|max:2000',
        ];
    }

    protected function prepare(array $data, Request $request, ?Model $record = null): array
    {
        $user = $request->user();
        if ($user->hasRole('staff')) {
            if ($record && $record->employee_id !== $user->employee_id) {
                abort(response()->json(['message' => 'You can only change your own requests.'], 403));
            }
            if (Setting::read('allow_staff_requests') !== '1') {
                abort(response()->json(['message' => 'Self-service re-deployment requests are currently closed.'], 403));
            }
            $data['employee_id'] = $user->employee_id ?? abort(response()->json(['message' => 'Your account is not linked to an officer record.'], 422));
        }
        if ($record && $record->status !== 'Pending') {
            abort(response()->json(['message' => "A {$record->status} request can no longer be edited."], 422));
        }
        if (! $record) {
            if (RedeploymentRequest::where('employee_id', $data['employee_id'])->where('status', 'Pending')->exists()) {
                abort(response()->json(['message' => 'This officer already has a pending re-deployment request.'], 422));
            }
            $data['current_ministry_id'] = \App\Models\Employee::whereKey($data['employee_id'])->value('ministry_id');
            $data['submitted_by'] = $user->id;
            $data['status'] = 'Pending';
        }

        return $data;
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $record = RedeploymentRequest::findOrFail($id);
        $user = $request->user();
        if ($user->hasRole('staff') ? $record->employee_id !== $user->employee_id : ! $user->hasRole('super_admin', 'hr_officer')) {
            return response()->json(['message' => 'You cannot withdraw this request.'], 403);
        }
        if ($record->status !== 'Pending') {
            return response()->json(['message' => 'Only pending requests can be withdrawn.'], 422);
        }
        $record->delete();

        return response()->json(['message' => 'Request withdrawn.']);
    }

    protected function afterSave(Model $record, Request $request, bool $created): void
    {
        if ($created) {
            $record->track('submitted', 'Re-deployment request submitted', "Submitted by {$request->user()->name}. Reason: {$record->reason_category}.");
        }
    }

    /**
     * Approving a request issues a Re-Deployment. The approver may confirm or
     * change the receiving MDA, duty station and effective date.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canApprove()) {
            return response()->json(['message' => 'Only Directors, Permanent Secretaries and the Head of Service can approve requests.'], 403);
        }
        $req = RedeploymentRequest::findOrFail($id);
        if ($req->status !== 'Pending') {
            return response()->json(['message' => "This request has already been {$req->status}."], 422);
        }
        $data = $request->validate([
            'remarks' => 'nullable|string|max:1000',
            'to_ministry_id' => 'nullable|exists:ministries,id',
            'to_state_id' => 'nullable|exists:states,id',
            'duty_station' => 'nullable|string|max:255',
            'effective_date' => 'nullable|date',
        ]);

        DB::transaction(function () use ($req, $data, $request) {
            $who = $request->user();
            $effective = Carbon::parse($data['effective_date'] ?? now()->addWeeks(2));
            $toMinistry = $data['to_ministry_id'] ?? $req->preferred_ministry_id;
            $deployment = Deployment::create([
                'employee_id' => $req->employee_id, 'type' => 'Re-Deployment', 'category' => $req->reason_category === 'Health / Medical' || $req->reason_category === 'Spouse Location' ? 'Compassionate' : 'General',
                'from_ministry_id' => $req->employee->ministry_id, 'from_department_id' => $req->employee->department_id,
                'to_ministry_id' => $toMinistry, 'to_state_id' => $data['to_state_id'] ?? $req->preferred_state_id,
                'duty_station' => $data['duty_station'] ?? 'Headquarters, '.\App\Models\Ministry::whereKey($toMinistry)->value('name'),
                'reason' => "Approved re-deployment request {$req->ref_no}: {$req->reason_category}.",
                'effective_date' => $effective->toDateString(),
                'reporting_deadline' => $effective->copy()->addDays((int) Setting::read('reporting_window_days'))->toDateString(),
                'status' => 'Approved', 'request_id' => $req->id, 'requested_by' => $req->submitted_by,
                'approved_by' => $who->id, 'decided_at' => now(), 'letter_issued_at' => now(),
            ]);
            $deployment->employee->update(['ministry_id' => $toMinistry, 'department_id' => null, 'unit_id' => null, 'date_of_present_appointment' => $effective]);
            $deployment->track('submitted', 'Re-Deployment raised from request', "Generated from request {$req->ref_no}.");
            $deployment->track('approved', 'Re-Deployment approved', "Approved by {$who->name} ({$who->role_label}).");
            $deployment->track('letter_issued', 'Deployment letter issued', 'Officer to report by '.$deployment->reporting_deadline->format('j M Y').'.');

            $req->update(['status' => 'Approved', 'approved_by' => $who->id, 'decided_at' => now(), 'remarks' => $data['remarks'] ?? null, 'deployment_id' => $deployment->id]);
            $req->track('approved', 'Request approved', trim("Approved by {$who->name}. ".($data['remarks'] ?? '')));
            $req->track('letter_issued', "Re-Deployment {$deployment->ref_no} issued", 'Deployment letter is available for download.');
        });

        return response()->json(['data' => $req->fresh($this->showWith), 'message' => 'Request approved and re-deployment letter issued.']);
    }

    protected function onDecided(Model $record, string $status, ?string $remarks): void
    {
        if ($status === 'Rejected') {
            $record->track('rejected', 'Request not approved', trim('Declined by '.request()->user()->name.'. '.($remarks ?? '')));
        }
    }
}
