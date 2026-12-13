<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deployment;
use App\Models\Employee;
use App\Models\RedeploymentRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Unauthenticated endpoints behind the QR codes printed on ID cards,
 * deployment letters and request slips. They return only what is needed to
 * confirm authenticity; personal details (NIN, phone, address) never leave.
 */
class PublicController extends Controller
{
    public function verify(string $token): JsonResponse
    {
        if (! preg_match('/^[0-9a-f-]{36}$/i', $token)) {
            return response()->json(['valid' => false, 'message' => 'Malformed verification code.'], 404);
        }

        if ($d = Deployment::with(['employee:id,title,first_name,middle_name,last_name,ippis_no,gender,photo,grade_level_id,designation_id,qr_token', 'employee.gradeLevel:id,name', 'employee.designation:id,name', 'toMinistry:id,name', 'fromMinistry:id,name', 'toState:id,name', 'events:id,trackable_id,trackable_type,stage,title,created_at'])->where('qr_token', $token)->first()) {
            return response()->json(['valid' => true, 'kind' => 'deployment', 'data' => [
                'ref_no' => $d->ref_no, 'type' => $d->type, 'status' => $d->status,
                'officer' => $this->officer($d->employee),
                'from' => $d->fromMinistry?->name, 'to' => $d->toMinistry?->name, 'state' => $d->toState?->name, 'duty_station' => $d->duty_station,
                'effective_date' => $d->effective_date?->toDateString(), 'reporting_deadline' => $d->reporting_deadline?->toDateString(),
                'issued_at' => $d->letter_issued_at, 'reported_at' => $d->reported_at,
                'timeline' => $d->events->map->only('stage', 'title', 'created_at'),
            ]]);
        }

        if ($e = Employee::with(['ministry:id,name', 'gradeLevel:id,name', 'designation:id,name', 'biometric:id,employee_id'])->where('qr_token', $token)->first()) {
            return response()->json(['valid' => true, 'kind' => 'officer', 'data' => $this->officer($e) + [
                'ministry' => $e->ministry?->name, 'employment_status' => $e->employment_status,
                'enrollment_status' => $e->enrollment_status, 'biometrics' => (bool) $e->biometric,
            ]]);
        }

        if ($r = RedeploymentRequest::with(['employee:id,title,first_name,middle_name,last_name,ippis_no,gender,photo,grade_level_id,designation_id,qr_token', 'preferredMinistry:id,name', 'events:id,trackable_id,trackable_type,stage,title,created_at'])->where('qr_token', $token)->first()) {
            return response()->json(['valid' => true, 'kind' => 'request', 'data' => [
                'ref_no' => $r->ref_no, 'status' => $r->status, 'officer' => $this->officer($r->employee),
                'preferred' => $r->preferredMinistry?->name, 'submitted_at' => $r->created_at,
                'timeline' => $r->events->map->only('stage', 'title', 'created_at'),
            ]]);
        }

        return response()->json(['valid' => false, 'message' => 'This code does not match any OHCSF record. The document may be forged.'], 404);
    }

    /** Public status check by reference number (no personal details). */
    public function track(Request $request): JsonResponse
    {
        $ref = strtoupper(trim((string) $request->validate(['ref' => 'required|string|max:60'])['ref']));
        $record = Deployment::where('ref_no', $ref)->first() ?? RedeploymentRequest::where('ref_no', $ref)->first();
        if (! $record) {
            return response()->json(['message' => "No record found for {$ref}."], 404);
        }

        return $this->verify($record->qr_token);
    }

    private function officer(?Employee $e): ?array
    {
        if (! $e) {
            return null;
        }

        return [
            'name' => trim("{$e->title} {$e->full_name}"), 'gender' => $e->gender, 'photo_url' => $e->photo_url,
            'ippis_masked' => str_repeat('•', max(strlen((string) $e->ippis_no) - 3, 0)).substr((string) $e->ippis_no, -3),
            'grade_level' => $e->gradeLevel?->name, 'designation' => $e->designation?->name, 'seed' => $e->id,
        ];
    }
}
