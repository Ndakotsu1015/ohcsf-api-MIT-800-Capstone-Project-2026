<?php

use App\Models\Deployment;
use App\Models\Employee;
use App\Models\Ministry;
use App\Models\RedeploymentRequest;
use App\Models\State;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;

beforeEach(fn () => $this->seed(DatabaseSeeder::class));

function signIn(string $role): User
{
    $user = User::where('role', $role)->firstOrFail();
    test()->actingAs($user, 'sanctum');

    return $user;
}

function deploymentPayload(Employee $e, Ministry $to): array
{
    return [
        'employee_id' => $e->id, 'type' => 'Re-Deployment', 'category' => 'General', 'to_ministry_id' => $to->id,
        'to_state_id' => State::where('name', 'FCT')->value('id'), 'duty_station' => 'Federal Secretariat Complex, Phase II, Abuja',
        'reason' => 'Staffing gap in the receiving MDA.', 'effective_date' => now()->addWeek()->toDateString(),
    ];
}

it('runs a re-deployment from request to approval, letter and QR reporting', function () {
    signIn('hr_officer');
    $e = Employee::where('ministry_id', 1)->where('id', '>', 6)->first();
    $to = Ministry::where('id', '!=', 1)->first();

    $created = $this->postJson('/api/deployments', deploymentPayload($e, $to))->assertCreated()
        ->assertJsonPath('data.status', 'Pending')->json('data');
    expect($created['ref_no'])->toStartWith('OHCSF/RDP/'.now()->year.'/')
        ->and($created['reporting_deadline'])->not->toBeNull();

    // HR cannot approve; a director can, which moves the officer and issues the letter.
    $this->postJson("/api/deployments/{$created['id']}/approve")->assertForbidden();
    signIn('director');
    $this->postJson("/api/deployments/{$created['id']}/approve", ['remarks' => 'OK'])->assertOk()->assertJsonPath('data.status', 'Approved');
    expect($e->fresh()->ministry_id)->toBe($to->id);

    $d = Deployment::find($created['id']);
    expect($d->letter_issued_at)->not->toBeNull()
        ->and($d->events()->pluck('stage')->all())->toBe(['submitted', 'approved', 'letter_issued']);

    // Desk officer scans the letter QR and logs reporting.
    signIn('hr_officer');
    $this->postJson('/api/reporting-logs/resolve', ['code' => "https://example.test/verify/{$d->qr_token}"])->assertOk()
        ->assertJsonPath('source', 'letter')->assertJsonPath('can_report', true)->assertJsonMissingPath('employee.nin');
    $this->postJson('/api/reporting-logs', ['deployment_id' => $d->id, 'method' => 'QR Scan'])->assertCreated();
    expect($d->fresh()->status)->toBe('Reported');
    $this->postJson('/api/reporting-logs', ['deployment_id' => $d->id, 'method' => 'QR Scan'])->assertStatus(422);
});

it('lets staff raise their own re-deployment request and approves it into a re-deployment', function () {
    $staff = signIn('staff');
    $other = Employee::where('id', '!=', $staff->employee_id)->first();
    RedeploymentRequest::where('employee_id', $staff->employee_id)->delete();
    $to = Ministry::where('id', '!=', Employee::find($staff->employee_id)->ministry_id)->first();

    $req = $this->postJson('/api/redeployment-requests', [
        'employee_id' => $other->id, // ignored: staff can only request for themselves
        'preferred_ministry_id' => $to->id, 'preferred_state_id' => State::first()->id,
        'reason_category' => 'Spouse Location', 'reason' => 'My spouse has been posted to Abuja and our children are in school there.',
    ])->assertCreated()->json('data');
    expect($req['employee_id'])->toBe($staff->employee_id)->and($req['ref_no'])->toContain('/RRQ/');

    // Staff cannot approve, see others' requests, or read the reports.
    $this->postJson("/api/redeployment-requests/{$req['id']}/approve")->assertForbidden();
    $this->getJson('/api/redeployment-requests/'.RedeploymentRequest::where('employee_id', '!=', $staff->employee_id)->value('id'))->assertForbidden();
    $this->getJson('/api/reports/summary')->assertForbidden();

    signIn('permanent_secretary');
    $this->postJson("/api/redeployment-requests/{$req['id']}/approve", ['remarks' => 'Approved'])->assertOk()
        ->assertJsonPath('data.status', 'Approved');
    $dep = Deployment::where('request_id', $req['id'])->firstOrFail();
    expect($dep->type)->toBe('Re-Deployment')->and($dep->status)->toBe('Approved')
        ->and(Employee::find($staff->employee_id)->ministry_id)->toBe($to->id);

    $this->getJson('/api/tracker/lookup?ref='.urlencode($req['ref_no']))->assertOk()
        ->assertJsonPath('kind', 'request')->assertJsonCount(3, 'data.events');
});

it('verifies QR codes publicly without leaking personal data', function () {
    $e = Employee::first();
    $this->getJson("/api/public/verify/{$e->qr_token}")->assertOk()
        ->assertJsonPath('valid', true)->assertJsonPath('kind', 'officer')
        ->assertJsonMissingPath('data.nin')->assertJsonMissingPath('data.phone');
    expect($this->getJson("/api/public/verify/{$e->qr_token}")->json('data.ippis_masked'))->toEndWith(substr($e->ippis_no, -3));

    $this->getJson('/api/public/verify/00000000-0000-0000-0000-000000000000')->assertNotFound()->assertJsonPath('valid', false);
    $ref = Deployment::first()->ref_no;
    $this->getJson('/api/public/track?ref='.urlencode($ref))->assertOk()->assertJsonPath('data.ref_no', $ref);
});

it('captures and verifies biometrics, updating enrollment status', function () {
    $e = Employee::doesntHave('biometric')->firstOrFail();
    signIn('staff');
    $this->postJson("/api/employees/{$e->id}/biometrics", [])->assertForbidden();

    signIn('hr_officer');
    $fingers = [['finger' => 'R1', 'quality' => 90], ['finger' => 'L1', 'quality' => 84]];
    $png = 'data:image/png;base64,'.base64_encode(base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='));
    $this->postJson("/api/employees/{$e->id}/biometrics", ['fingers' => $fingers, 'template' => 'abc', 'face_image' => $png])
        ->assertCreated()->assertJsonPath('data.quality', 87)->assertJsonMissingPath('data.template_hash');
    expect($e->fresh()->enrollment_status)->toBe('Enrolled');

    $this->postJson("/api/employees/{$e->id}/biometrics/verify", ['finger' => 'R1', 'score' => 93])->assertOk()->assertJsonPath('matched', true);
    $this->postJson("/api/employees/{$e->id}/biometrics/verify", ['finger' => 'R5', 'score' => 93])->assertOk()->assertJsonPath('matched', false);

    $this->postJson("/api/employees/{$e->id}/verify-enrollment")->assertForbidden();
    signIn('director');
    $this->postJson("/api/employees/{$e->id}/verify-enrollment")->assertOk();
    expect($e->fresh()->enrollment_status)->toBe('Verified');
});

it('lists the tracker by status and restricts settings to the administrator', function () {
    signIn('director');
    $res = $this->getJson('/api/tracker?status=Rejected')->assertOk()->json();
    expect(collect($res['data'])->pluck('status')->unique()->all())->toBe(['Rejected'])
        ->and($res['counts']['Pending'])->toBeGreaterThan(0);
    $this->putJson('/api/settings', ['reporting_window_days' => 21])->assertForbidden();

    signIn('super_admin');
    $this->putJson('/api/settings', ['reporting_window_days' => 21, 'require_biometric_for_reporting' => true])->assertOk()
        ->assertJsonPath('data.reporting_window_days', '21')->assertJsonPath('data.require_biometric_for_reporting', '1');
});
