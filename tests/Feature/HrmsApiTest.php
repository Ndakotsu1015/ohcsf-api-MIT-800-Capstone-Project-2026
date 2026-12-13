<?php

use App\Models\Designation;
use App\Models\Employee;
use App\Models\GradeLevel;
use App\Models\LeaveType;
use App\Models\Lga;
use App\Models\Ministry;
use App\Models\Promotion;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoStaffSeeder;

beforeEach(fn () => $this->seed(DatabaseSeeder::class));

function actingAsRole(string $role): User
{
    $user = User::where('role', $role)->firstOrFail();
    test()->actingAs($user, 'sanctum');

    return $user;
}

it('signs in with valid credentials and rejects bad ones', function () {
    $this->postJson('/api/auth/login', ['email' => 'hr@ohcsf.gov.ng', 'password' => 'password'])
        ->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'name', 'role', 'role_label', 'can_approve']]);

    $this->postJson('/api/auth/login', ['email' => 'hr@ohcsf.gov.ng', 'password' => 'wrong'])
        ->assertStatus(422)->assertJsonValidationErrors('email');
});

it('protects the API from anonymous users', function () {
    $this->getJson('/api/employees')->assertStatus(401);
});

it('returns dashboard statistics', function () {
    actingAsRole('hocsf');
    $this->getJson('/api/dashboard')->assertOk()
        ->assertJsonPath('totals.staff', DemoStaffSeeder::STAFF_COUNT)
        ->assertJsonStructure(['totals', 'pending', 'by_gender', 'by_zone', 'by_grade_level', 'deployment_trend', 'deployment_status', 'upcoming_retirements', 'circulars']);
});

it('lists, searches and filters staff', function () {
    actingAsRole('hr_officer');
    $e = Employee::first();

    $this->getJson('/api/employees?search='.urlencode($e->file_no))->assertOk()->assertJsonPath('data.0.id', $e->id);
    $res = $this->getJson('/api/employees?gender=Female&per_page=100')->assertOk();
    expect(collect($res->json('data'))->pluck('gender')->unique()->values()->all())->toBe(['Female']);
});

it('creates a staff record with Nigerian field validation', function () {
    actingAsRole('hr_officer');
    $payload = [
        'file_no' => 'OHCSF/P/00001', 'ippis_no' => '000123', 'title' => 'Mrs', 'first_name' => 'Ngozi', 'last_name' => 'Okafor',
        'gender' => 'Female', 'date_of_birth' => '1990-04-12', 'marital_status' => 'Married', 'phone' => '08031234567',
        'email' => 'ngozi.okafor.test@ohcsf.gov.ng', 'nin' => '12345678901', 'state_id' => 22,
        'lga_id' => Lga::where('state_id', 22)->value('id'), 'ministry_id' => Ministry::first()->id,
        'cadre_id' => 2, 'designation_id' => Designation::where('cadre_id', 2)->value('id'), 'grade_level_id' => 8, 'step' => 2,
        'date_of_first_appointment' => '2015-03-01', 'employment_status' => 'Active',
    ];
    $this->postJson('/api/employees', $payload)->assertCreated()->assertJsonPath('data.full_name', 'Ngozi Okafor');

    $this->postJson('/api/employees', array_merge($payload, ['file_no' => 'X/1', 'ippis_no' => '1', 'email' => 'x@y.ng', 'phone' => '12345', 'nin' => '123']))
        ->assertStatus(422)->assertJsonValidationErrors(['phone', 'nin']);
});

it('stops staff users from editing records', function () {
    actingAsRole('staff');
    $this->putJson('/api/employees/'.Employee::first()->id, [])->assertForbidden();
});

it('counts leave in working days', function () {
    actingAsRole('hr_officer');
    $res = $this->postJson('/api/leave-requests', [
        'employee_id' => Employee::first()->id, 'leave_type_id' => LeaveType::first()->id,
        'start_date' => '2027-01-04', 'end_date' => '2027-01-15', // Monday to Friday of the following week
    ])->assertCreated();
    expect($res->json('data.days'))->toBe(10);
});

it('promotes an officer on approval', function () {
    $e = Employee::whereHas('gradeLevel', fn ($q) => $q->where('level', 8))->first();
    $promo = Promotion::create([
        'employee_id' => $e->id, 'year' => now()->year, 'from_grade_level_id' => $e->grade_level_id,
        'to_grade_level_id' => GradeLevel::where('level', 9)->value('id'), 'status' => 'Pending',
    ]);
    actingAsRole('permanent_secretary');
    $this->postJson("/api/promotions/{$promo->id}/approve")->assertOk();
    expect($e->fresh()->gradeLevel->level)->toBe(9);
});

it('computes the APER score and rating', function () {
    actingAsRole('director');
    $res = $this->postJson('/api/appraisals', [
        'employee_id' => Employee::first()->id, 'year' => 2030, 'job_knowledge' => 5, 'quality_of_work' => 5, 'punctuality' => 4,
        'initiative' => 5, 'communication' => 4, 'leadership' => 4,
    ])->assertCreated();
    expect($res->json('data.total_score'))->toBe(90)->and($res->json('data.rating'))->toBe('Outstanding');
});

it('lists upcoming retirements by the 60-years / 35-years rule', function () {
    actingAsRole('hr_officer');
    $res = $this->getJson('/api/retirements?months=24')->assertOk();
    expect($res->json('summary.total'))->toBeGreaterThan(0)
        ->and($res->json('data.0.retirement_basis'))->toBeIn(['Age (60 years)', 'Service (35 years)']);
});

it('restricts user management to administrators', function () {
    actingAsRole('hr_officer');
    $this->getJson('/api/users')->assertForbidden();
    actingAsRole('super_admin');
    $this->getJson('/api/users')->assertOk()->assertJsonPath('total', 6);
});

it('records an audit trail for changes made through the API', function () {
    actingAsRole('super_admin');
    $this->putJson('/api/cadres/1', ['name' => 'General Services (Revised)', 'code' => 'GEN'])->assertOk();
    $this->getJson('/api/activity-logs?subject_type=Cadre')->assertOk()->assertJsonPath('data.0.action', 'updated');
});

it('limits staff users to their own officer record', function () {
    $staff = \App\Models\User::where('email', 'staff@ohcsf.gov.ng')->first();
    $other = \App\Models\Employee::where('id', '!=', $staff->employee_id)->first();

    $this->actingAs($staff)->getJson("/api/employees/{$staff->employee_id}")->assertOk();
    $this->actingAs($staff)->getJson("/api/employees/{$other->id}")->assertForbidden();
    expect($this->actingAs($staff)->getJson('/api/employees')->json('total'))->toBe(1);
});
