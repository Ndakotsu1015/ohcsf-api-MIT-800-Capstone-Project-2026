<?php

namespace Database\Seeders;

use App\Models\Biometric;
use App\Models\Deployment;
use App\Models\RedeploymentRequest;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Demo data for the Deployment & Redeployment Management System:
 * enrollment + biometrics, deployments, re-deployments, requests,
 * tracking timelines and the QR reporting log.
 */
class DemoDeploymentSeeder extends Seeder
{
    private const STATIONS = [
        'FCT' => ['Federal Secretariat Complex, Phase I, Abuja', 'Federal Secretariat Complex, Phase II, Abuja', 'Federal Secretariat Complex, Phase III, Abuja', 'Head of Service Annex, Garki, Abuja'],
        'Lagos' => ['Federal Secretariat, Ikoyi, Lagos', 'Federal Government Liaison Office, Alagbon, Lagos'],
        'Kano' => ['Federal Secretariat, Kano', 'North-West Zonal Office, Kano'],
        'Kaduna' => ['Federal Secretariat, Kaduna'],
        'Rivers' => ['Federal Secretariat, Port Harcourt', 'South-South Zonal Office, Port Harcourt'],
        'Enugu' => ['Federal Secretariat, Independence Layout, Enugu', 'South-East Zonal Office, Enugu'],
        'Oyo' => ['Federal Secretariat, Ikolaba, Ibadan', 'South-West Zonal Office, Ibadan'],
        'Borno' => ['Federal Secretariat, Maiduguri', 'North-East Zonal Office, Maiduguri'],
        'Plateau' => ['Federal Secretariat, Jos'],
        'Cross River' => ['Federal Secretariat, Calabar'],
        'Sokoto' => ['Federal Secretariat, Sokoto'],
        'Bauchi' => ['Federal Secretariat, Bauchi', 'North-East Zonal Office, Bauchi'],
        'Edo' => ['Federal Secretariat, Benin City'],
        'Kwara' => ['Federal Secretariat, Ilorin'],
        'Benue' => ['Federal Secretariat, Makurdi', 'North-Central Zonal Office, Makurdi'],
        'Akwa Ibom' => ['Federal Secretariat, Uyo'],
        'Niger' => ['Federal Secretariat, Minna'],
    ];

    private const REASONS = [
        'General' => ['Deployment to address staffing gaps identified in the 2025 personnel audit.', 'Routine deployment in line with the Federal Civil Service Strategy & Implementation Plan (FCSSIP 25).', 'Rationalisation of staff strength across MDAs following the IPPIS nominal roll clean-up.', 'Deployment to strengthen the Reform Coordination and Service Improvement Department.'],
        'Special' => ['Officer has specialised ICT skills required for the 1Gov Cloud / ECM roll-out.', 'Required to coordinate the IPPIS HR module integration in the receiving MDA.', 'Special deployment to support a presidential priority project.'],
        'Compassionate' => ['Officer\'s spouse was transferred; deployment to keep the family together.', 'Medical grounds: officer requires proximity to a teaching hospital.', 'To enable the officer care for an aged parent with a chronic condition.'],
        'Secondment' => ['Secondment to a federal agency for an initial period of two years.', 'Secondment to support the National Population Commission census exercise.'],
        'Disciplinary' => ['Re-deployment following the recommendation of the Senior Staff Committee.'],
    ];

    private const REQUEST_REASONS = [
        'Spouse Location' => 'My spouse, also a federal civil servant, has been posted to %s. I request re-deployment to be with my family.',
        'Health / Medical' => 'On medical advice I need to be close to a teaching hospital for ongoing treatment. Medical report attached to my file.',
        'Career Development' => 'I hold a Master\'s degree relevant to the mandate of %s and wish to contribute my skills there.',
        'Skill Mismatch' => 'My professional qualification is not utilised in my current schedule. %s has a vacancy matching my cadre.',
        'Security Concerns' => 'Insecurity around my current duty station has made daily commuting unsafe for me and my family.',
        'Family Responsibilities' => 'I am the sole caregiver to my aged parents and request a posting closer to home.',
        'Staff Rationalisation' => 'My department has been merged and my schedule abolished; I request re-deployment to %s.',
        'Further Studies' => 'I have secured admission for a part-time PhD programme near %s and request to be re-deployed there.',
    ];

    private array $users;
    private array $stateIds;
    private $ministries;
    private $depts;
    private int $deploySeq = 0;
    private array $seq = [];

    public function run(): void
    {
        mt_srand(77001);
        $this->users = User::pluck('id', 'role')->all();
        $this->stateIds = DB::table('states')->pluck('id', 'name')->all();
        $this->ministries = DB::table('ministries')->get(['id', 'name', 'acronym'])->keyBy('id');
        $this->depts = DB::table('departments')->get(['id', 'ministry_id'])->groupBy('ministry_id');

        $this->enrollment();
        $employees = DB::table('employees')->orderBy('id')->get(['id', 'ministry_id', 'department_id', 'date_of_first_appointment', 'enrolled_at']);

        $staffId = DB::table('users')->where('role', 'staff')->value('employee_id');
        $chosen = $employees->where('id', '>', 6)->random(380)->keyBy('id');

        // 1) Deployments / re-deployments raised by HR.
        foreach ($chosen as $e) {
            $type = $this->weighted(['Deployment' => 42, 'Re-Deployment' => 58]);
            $this->deployment($e, $type);
        }

        // 2) Re-deployment requests (some approved into re-deployments).
        foreach ($employees->where('id', '>', 6)->whereNotIn('id', $chosen->keys())->random(150) as $e) {
            $this->request($e);
        }

        // 3) The demo staff account: a reported deployment and a pending request.
        $staff = $employees->firstWhere('id', $staffId);
        $this->deployment($staff, 'Deployment', 'Reported', now()->subYears(3)->subDays(40));
        $this->request($staff, 'Pending', now()->subDays(9));

        // 4) Fresh pending work for the approval queue.
        foreach ($employees->where('id', '>', 6)->random(18) as $e) {
            if (! DB::table('deployments')->where('employee_id', $e->id)->where('status', 'Pending')->exists()) {
                $this->deployment($e, $this->weighted(['Deployment' => 40, 'Re-Deployment' => 60]), 'Pending', now()->subDays(mt_rand(0, 6))->subHours(mt_rand(0, 20)));
            }
        }
    }

    private function enrollment(): void
    {
        $hr = $this->users['hr_officer'];
        $ids = DB::table('employees')->pluck('id');
        $fingers = array_keys(Biometric::FINGERS);
        $rows = [];
        foreach ($ids as $id) {
            $enrolledAt = now()->subDays(mt_rand(3, 620))->setTime(mt_rand(8, 16), mt_rand(0, 59));
            $hasBio = $id <= 6 || mt_rand(1, 100) <= 86;
            $status = ! $hasBio ? 'Pending' : ($id <= 6 || mt_rand(1, 100) <= 72 ? 'Verified' : 'Enrolled');
            DB::table('employees')->where('id', $id)->update([
                'qr_token' => (string) Str::uuid(), 'enrollment_status' => $status, 'enrolled_at' => $enrolledAt,
                'enrolled_by' => $hr, 'verified_at' => $status === 'Verified' ? $enrolledAt->copy()->addDays(mt_rand(1, 12)) : null,
            ]);
            if ($hasBio) {
                $set = mt_rand(1, 100) <= 70 ? $fingers : ['R1', 'R2', 'L1', 'L2'];
                $caps = array_map(fn ($f) => ['finger' => $f, 'quality' => mt_rand(64, 99)], $set);
                $verifications = mt_rand(0, 14);
                $rows[] = [
                    'employee_id' => $id, 'face_image' => null, 'fingers' => json_encode($caps),
                    'template_hash' => hash('sha256', Str::random(64)),
                    'device' => ['SecuGen Hamster Pro 20', 'DigitalPersona U.are.U 4500', 'Futronic FS88H'][mt_rand(0, 2)],
                    'quality' => (int) round(collect($caps)->avg('quality')), 'verifications' => $verifications,
                    'last_verified_at' => $verifications ? now()->subDays(mt_rand(0, 60))->subMinutes(mt_rand(0, 900)) : null,
                    'captured_by' => $hr, 'captured_at' => $enrolledAt, 'created_at' => $enrolledAt, 'updated_at' => $enrolledAt,
                ];
            }
        }
        foreach (array_chunk($rows, 200) as $chunk) {
            DB::table('biometrics')->insert($chunk);
        }
    }

    private function deployment(object $e, string $type, ?string $status = null, ?Carbon $created = null): int
    {
        $created ??= now()->subDays(mt_rand(1, 700))->setTime(mt_rand(8, 16), mt_rand(0, 59));
        $ageDays = $created->diffInDays(now());
        $status ??= match (true) {
            $ageDays < 20 => $this->weighted(['Pending' => 55, 'Approved' => 35, 'Rejected' => 10]),
            $ageDays < 60 => $this->weighted(['Approved' => 50, 'Reported' => 30, 'Pending' => 8, 'Rejected' => 12]),
            default => $this->weighted(['Reported' => 82, 'Approved' => 4, 'Rejected' => 14]),
        };
        $category = $type === 'Deployment'
            ? $this->weighted(['General' => 80, 'Special' => 20])
            : $this->weighted(['General' => 58, 'Special' => 14, 'Compassionate' => 16, 'Secondment' => 9, 'Disciplinary' => 3]);

        // Approved/reported moves end at the officer's current MDA.
        $other = $this->otherMinistry($e->ministry_id);
        $moved = in_array($status, ['Approved', 'Reported'], true);
        $to = $moved ? $e->ministry_id : $other;
        $from = $type === 'Deployment' ? null : ($moved ? $other : $e->ministry_id);

        [$stateName, $station] = $this->station($to);
        $effective = $created->copy()->addDays(mt_rand(10, 35));
        $deadline = $effective->copy()->addDays(14);
        $decided = $status === 'Pending' ? null : $created->copy()->addDays(mt_rand(1, 9))->addHours(mt_rand(1, 6));
        if ($decided && $decided->isFuture()) {
            $decided = now()->subHours(mt_rand(1, 10));
        }
        $reportedAt = null;
        if ($status === 'Reported') {
            $reportedAt = $effective->copy()->addDays($this->weighted(['early' => 78, 'late' => 22]) === 'early' ? mt_rand(-3, 12) : mt_rand(15, 30))->setTime(mt_rand(8, 11), mt_rand(0, 59));
            if ($reportedAt->isFuture() || $reportedAt->lt($decided)) {
                $reportedAt = $decided->copy()->addDays(mt_rand(1, 3));
            }
        }
        $approver = $this->approverId();

        $id = DB::table('deployments')->insertGetId([
            'ref_no' => $this->ref($type === 'Deployment' ? 'DEP' : 'RDP', $created), 'qr_token' => (string) Str::uuid(),
            'employee_id' => $e->id, 'type' => $type, 'category' => $category,
            'from_ministry_id' => $from, 'from_department_id' => $from ? optional($this->depts[$from] ?? null)->random()?->id : null,
            'to_ministry_id' => $to, 'to_department_id' => $moved ? $e->department_id : optional($this->depts[$to] ?? null)->random()?->id,
            'to_state_id' => $this->stateIds[$stateName], 'duty_station' => $station,
            'reason' => self::REASONS[$category][array_rand(self::REASONS[$category])],
            'effective_date' => $effective->toDateString(), 'reporting_deadline' => $deadline->toDateString(),
            'status' => $status, 'requested_by' => $this->users['hr_officer'],
            'approved_by' => $decided ? $approver : null, 'decided_at' => $decided,
            'letter_issued_at' => $moved ? $decided : null, 'reported_at' => $reportedAt,
            'remarks' => match ($status) {
                'Rejected' => ['Not approved: receiving MDA has no vacancy on the officer\'s grade level.', 'Declined: the officer is due for retirement within 12 months.', 'Not approved: officer is currently on a training programme.'][mt_rand(0, 2)],
                'Approved', 'Reported' => 'Approved. Officer to report to the Director (DAR) of the receiving MDA.',
                default => null,
            },
            'created_at' => $created, 'updated_at' => $reportedAt ?? $decided ?? $created,
        ]);

        $events = [['submitted', "{$type} request submitted", 'Raised by Mr Terver Iorver (DAR Officer).', $created]];
        $approverName = DB::table('users')->where('id', $approver)->value('name');
        if ($status === 'Rejected') {
            $events[] = ['rejected', "{$type} not approved", "Declined by {$approverName}.", $decided];
        }
        if ($moved) {
            $events[] = ['approved', "{$type} approved", "Approved by {$approverName}.", $decided];
            $events[] = ['letter_issued', 'Deployment letter issued', 'QR-secured letter generated. Officer to report by '.$deadline->format('j M Y').'.', $decided->copy()->addMinutes(2)];
        }
        if ($reportedAt) {
            $onTime = $reportedAt->lte($deadline->copy()->endOfDay());
            $method = $this->weighted(['QR Scan' => 62, 'Biometric' => 26, 'Manual' => 12]);
            $events[] = ['reported', 'Officer reported for duty', "Verified by Mr Terver Iorver via {$method}".($onTime ? '.' : ' (after the reporting deadline).'), $reportedAt];
            DB::table('reporting_logs')->insert([
                'deployment_id' => $id, 'employee_id' => $e->id, 'ministry_id' => $to, 'reported_at' => $reportedAt,
                'method' => $method, 'on_time' => $onTime, 'location' => $station,
                'remarks' => $onTime ? null : 'Officer reported after the deadline; explanation filed.',
                'verified_by' => $this->users['hr_officer'], 'created_at' => $reportedAt, 'updated_at' => $reportedAt,
            ]);
        }
        $this->events(Deployment::class, $id, $events);

        return $id;
    }

    private function request(object $e, ?string $status = null, ?Carbon $created = null): void
    {
        $created ??= now()->subDays(mt_rand(0, 420))->setTime(mt_rand(8, 18), mt_rand(0, 59));
        $status ??= $created->diffInDays(now()) < 25
            ? $this->weighted(['Pending' => 75, 'Approved' => 15, 'Rejected' => 10])
            : $this->weighted(['Approved' => 58, 'Rejected' => 30, 'Pending' => 12]);
        $reason = array_rand(self::REQUEST_REASONS);
        $approved = $status === 'Approved';
        // An approved request moved the officer: preferred == current MDA.
        $preferred = $approved ? $e->ministry_id : $this->otherMinistry($e->ministry_id);
        $current = $approved ? $this->otherMinistry($e->ministry_id) : $e->ministry_id;
        [$stateName] = $this->station($preferred);
        $decided = $status === 'Pending' ? null : $created->copy()->addDays(mt_rand(2, 18));
        if ($decided && $decided->isFuture()) {
            $decided = now()->subHours(mt_rand(1, 20));
        }
        $approver = $this->approverId();
        $name = $this->ministries[$preferred]->name;
        $empName = DB::table('employees')->where('id', $e->id)->selectRaw("title || ' ' || first_name || ' ' || last_name as n")->value('n');

        $id = DB::table('redeployment_requests')->insertGetId([
            'ref_no' => $this->ref('RRQ', $created), 'qr_token' => (string) Str::uuid(), 'employee_id' => $e->id,
            'current_ministry_id' => $current, 'preferred_ministry_id' => $preferred, 'preferred_state_id' => $this->stateIds[$stateName],
            'reason_category' => $reason, 'reason' => sprintf(self::REQUEST_REASONS[$reason], $name),
            'status' => $status, 'submitted_by' => mt_rand(0, 1) ? $this->users['hr_officer'] : $this->users['staff'],
            'approved_by' => $decided ? $approver : null, 'decided_at' => $decided,
            'remarks' => match ($status) {
                'Rejected' => ['The preferred MDA has no vacancy for the officer\'s cadre.', 'Officer has not spent the minimum three years at the current duty post.', 'Insufficient supporting documents; re-apply with a medical report.'][mt_rand(0, 2)],
                'Approved' => 'Approved on compassionate/organisational grounds.',
                default => null,
            },
            'created_at' => $created, 'updated_at' => $decided ?? $created,
        ]);

        $approverName = DB::table('users')->where('id', $approver)->value('name');
        $events = [['submitted', 'Re-deployment request submitted', "Submitted for {$empName}. Reason: {$reason}.", $created]];
        if ($status === 'Rejected') {
            $events[] = ['rejected', 'Request not approved', "Declined by {$approverName}.", $decided];
        }
        if ($approved) {
            $events[] = ['approved', 'Request approved', "Approved by {$approverName}.", $decided];
            $depId = $this->deploymentFromRequest($e, $id, $current, $preferred, $stateName, $decided, $approver, $created);
            $ref = DB::table('deployments')->where('id', $depId)->value('ref_no');
            $events[] = ['letter_issued', "Re-Deployment {$ref} issued", 'Deployment letter is available for download.', $decided->copy()->addMinutes(3)];
            DB::table('redeployment_requests')->where('id', $id)->update(['deployment_id' => $depId]);
        }
        $this->events(RedeploymentRequest::class, $id, $events);
    }

    private function deploymentFromRequest(object $e, int $requestId, int $from, int $to, string $stateName, Carbon $decided, int $approver, Carbon $created): int
    {
        $effective = $decided->copy()->addDays(mt_rand(10, 21));
        $deadline = $effective->copy()->addDays(14);
        $reportedAt = $effective->copy()->addDays(mt_rand(-2, 16))->setTime(mt_rand(8, 11), mt_rand(0, 59));
        $reported = $reportedAt->isPast();
        $station = self::STATIONS[$stateName][array_rand(self::STATIONS[$stateName])];
        $id = DB::table('deployments')->insertGetId([
            'ref_no' => $this->ref('RDP', $decided), 'qr_token' => (string) Str::uuid(), 'employee_id' => $e->id,
            'type' => 'Re-Deployment', 'category' => 'Compassionate', 'from_ministry_id' => $from, 'to_ministry_id' => $to,
            'to_department_id' => $e->department_id, 'to_state_id' => $this->stateIds[$stateName], 'duty_station' => $station,
            'reason' => 'Approved re-deployment request.', 'effective_date' => $effective->toDateString(), 'reporting_deadline' => $deadline->toDateString(),
            'status' => $reported ? 'Reported' : 'Approved', 'request_id' => $requestId, 'requested_by' => $this->users['hr_officer'],
            'approved_by' => $approver, 'decided_at' => $decided, 'letter_issued_at' => $decided, 'reported_at' => $reported ? $reportedAt : null,
            'remarks' => 'Approved. Officer to report to the Director (DAR) of the receiving MDA.',
            'created_at' => $decided, 'updated_at' => $reported ? $reportedAt : $decided,
        ]);
        $events = [
            ['submitted', 'Re-Deployment raised from request', 'Generated from an approved re-deployment request.', $decided],
            ['approved', 'Re-Deployment approved', 'Approved together with the request.', $decided->copy()->addMinute()],
            ['letter_issued', 'Deployment letter issued', 'Officer to report by '.$deadline->format('j M Y').'.', $decided->copy()->addMinutes(2)],
        ];
        if ($reported) {
            $onTime = $reportedAt->lte($deadline->copy()->endOfDay());
            $events[] = ['reported', 'Officer reported for duty', 'Verified by Mr Terver Iorver via QR Scan.', $reportedAt];
            DB::table('reporting_logs')->insert([
                'deployment_id' => $id, 'employee_id' => $e->id, 'ministry_id' => $to, 'reported_at' => $reportedAt, 'method' => 'QR Scan',
                'on_time' => $onTime, 'location' => $station, 'remarks' => null, 'verified_by' => $this->users['hr_officer'],
                'created_at' => $reportedAt, 'updated_at' => $reportedAt,
            ]);
        }
        $this->events(Deployment::class, $id, $events);

        return $id;
    }

    private function events(string $type, int $id, array $events): void
    {
        $hr = $this->users['hr_officer'];
        DB::table('workflow_events')->insert(array_map(fn ($ev) => [
            'trackable_type' => $type, 'trackable_id' => $id, 'stage' => $ev[0], 'title' => $ev[1], 'note' => $ev[2],
            'user_id' => in_array($ev[0], ['submitted', 'reported'], true) ? $hr : $this->approverId(), 'created_at' => $ev[3],
        ], $events));
    }

    /** Sequential reference per code and year, e.g. OHCSF/RDP/2026/00042. */
    private function ref(string $code, Carbon $at): string
    {
        $key = $code.$at->year;
        $this->seq[$key] = ($this->seq[$key] ?? 0) + 1;

        return sprintf('OHCSF/%s/%d/%05d', $code, $at->year, $this->seq[$key]);
    }

    private function station(int $ministryId): array
    {
        // Most officers serve at headquarters in Abuja; the rest in zonal offices.
        $state = mt_rand(1, 100) <= 62 ? 'FCT' : array_rand(self::STATIONS);

        return [$state, self::STATIONS[$state][array_rand(self::STATIONS[$state])]];
    }

    private function otherMinistry(int $current): int
    {
        do {
            $id = $this->ministries->keys()->random();
        } while ($id === $current);

        return $id;
    }

    private function approverId(): int
    {
        return $this->users[['director', 'permanent_secretary', 'hocsf'][mt_rand(0, 2)]];
    }

    private function weighted(array $weights): string
    {
        $r = mt_rand(1, array_sum($weights));
        foreach ($weights as $k => $w) {
            if (($r -= $w) <= 0) {
                return (string) $k;
            }
        }

        return (string) array_key_first($weights);
    }
}
