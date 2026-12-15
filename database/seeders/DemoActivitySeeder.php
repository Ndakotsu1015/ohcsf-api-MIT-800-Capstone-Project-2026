<?php

namespace Database\Seeders;

use App\Http\Controllers\Api\AppraisalController;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DemoActivitySeeder extends Seeder
{
    private $employees;

    private array $users;

    public function run(): void
    {
        mt_srand(4242);
        $this->employees = DB::table('employees')->get(['id', 'first_name', 'last_name', 'gender', 'ministry_id', 'department_id', 'grade_level_id', 'cadre_id', 'date_of_present_appointment', 'marital_status']);
        $this->users = User::pluck('id', 'role')->all();

        $this->leave();
        $this->trainings();
        $this->promotions();
        $this->appraisals();
        $this->circulars();
        $this->activity();
    }

    private function approverId(): int
    {
        return $this->users[['director', 'permanent_secretary', 'hocsf'][mt_rand(0, 2)]];
    }

    private function leave(): void
    {
        $types = DB::table('leave_types')->get()->keyBy('name');
        $rows = [];
        $onLeave = [];
        foreach ($this->employees->random(320) as $e) {
            $name = $this->weighted([
                'Annual Leave' => 55, 'Casual Leave' => 15, 'Sick Leave' => 9, 'Examination Leave' => 5, 'Compassionate Leave' => 4,
                ($e->gender === 'Female' ? 'Maternity Leave' : 'Paternity Leave') => $e->marital_status === 'Married' ? 7 : 1,
                'Study Leave with Pay' => 2,
            ]);
            $type = $types[$name];
            $start = Carbon::parse(now()->subDays(mt_rand(-75, 330)))->startOfDay();
            while ($start->isWeekend()) {
                $start->addDay();
            }
            $days = min($type->days_allowed, match ($name) { 'Annual Leave' => mt_rand(10, 30), 'Maternity Leave' => 112, 'Study Leave with Pay' => mt_rand(60, 180), default => mt_rand(2, $type->days_allowed) });
            $end = $start->copy()->addWeekdays($days - 1);
            $future = $start->isFuture();
            $status = $future ? $this->weighted(['Pending' => 60, 'Approved' => 35, 'Rejected' => 5]) : $this->weighted(['Approved' => 85, 'Rejected' => 8, 'Pending' => 7]);
            if ($status === 'Approved' && $start->lte(now()) && $end->gte(now())) {
                $onLeave[] = $e->id;
            }
            $created = $start->copy()->subDays(mt_rand(7, 30));
            $rows[] = [
                'employee_id' => $e->id, 'leave_type_id' => $type->id, 'start_date' => $start->toDateString(), 'end_date' => $end->toDateString(),
                'days' => $days, 'reason' => $this->reason($name),
                'relief_officer_id' => $this->employees->where('ministry_id', $e->ministry_id)->where('id', '!=', $e->id)->random()?->id,
                'status' => $status, 'approved_by' => $status === 'Pending' ? null : $this->approverId(),
                'decided_at' => $status === 'Pending' ? null : $created->copy()->addDays(mt_rand(1, 5)),
                'remarks' => $status === 'Rejected' ? 'Deferred due to exigencies of service. Please re-apply next quarter.' : null,
                'created_at' => $created, 'updated_at' => $created,
            ];
        }
        DB::table('leave_requests')->insert($rows);
        DB::table('employees')->whereIn('id', $onLeave)->where('employment_status', 'Active')->update(['employment_status' => 'On Leave']);
    }

    private function reason(string $type): string
    {
        return match ($type) {
            'Annual Leave' => ['Annual vacation with family in my home town.', 'To attend to family matters and rest.', 'Annual leave for the current year.'][mt_rand(0, 2)],
            'Casual Leave' => 'To attend a family traditional marriage ceremony.',
            'Sick Leave' => 'Medical advice from the National Hospital, Abuja.',
            'Maternity Leave' => 'Maternity leave as approved by the Public Service Rules.',
            'Paternity Leave' => 'Wife delivered of a baby.',
            'Examination Leave' => 'Writing the ICAN / CIPM professional examination.',
            'Compassionate Leave' => 'Bereavement — burial of a close family member.',
            default => 'Approved postgraduate programme.',
        };
    }

    private function trainings(): void
    {
        $catalogue = [
            ['Leadership Development Programme for Directors', 'Administrative Staff College of Nigeria (ASCON)', 'Leadership', 'ASCON, Topo-Badagry, Lagos', 'Physical', 750000, 15],
            ['Mandatory Pre-Promotion Training (GL 13 – 14)', 'Public Service Institute of Nigeria (PSIN)', 'Promotion', 'PSIN, Kubwa, Abuja', 'Physical', 180000, 15],
            ['Digital Literacy & 1Gov Enterprise Content Management (ECM)', 'Galaxy Backbone Limited', 'Digital Skills', 'OHCSF ICT Training Centre, Abuja', 'Hybrid', 95000, 15],
            ['IPPIS HR Module & Payroll Administration', 'IPPIS Department, OAGF', 'Finance & Payroll', 'Treasury House, Garki, Abuja', 'Physical', 120000, 15],
            ['Public Procurement Act 2007: Compliance & Practice', 'Bureau of Public Procurement (BPP)', 'Procurement', 'BPP Training Hall, Maitama, Abuja', 'Physical', 150000, 15],
            ['Financial Regulations & GIFMIS for Non-Finance Officers', 'Federal Training Centre (FTC), Kaduna', 'Finance & Payroll', 'Federal Training Centre, Kaduna', 'Physical', 85000, 15],
            ['Records & Registry Management', 'Federal Training Centre (FTC), Enugu', 'Administration', 'Federal Training Centre, Enugu', 'Physical', 70000, 15],
            ['SERVICOM: Service Delivery & Customer Care', 'SERVICOM Office', 'Service Delivery', 'Virtual (Zoom)', 'Virtual', 25000, 15],
            ['Cybersecurity Awareness for Public Servants', 'National Information Technology Development Agency (NITDA)', 'Digital Skills', 'Virtual (MS Teams)', 'Virtual', 30000, 15],
            ['Data Analytics for Evidence-Based Policy', 'National Bureau of Statistics (NBS)', 'Policy & Planning', 'NBS Headquarters, Central Area, Abuja', 'Hybrid', 140000, 15],
            ['Strategic Thinking & Policy Formulation (GL 15 – 16)', 'Administrative Staff College of Nigeria (ASCON)', 'Leadership', 'ASCON, Topo-Badagry, Lagos', 'Physical', 620000, 15],
            ['Mandatory Pre-Promotion Training (GL 07 – 10)', 'Public Service Institute of Nigeria (PSIN)', 'Promotion', 'PSIN, Kubwa, Abuja', 'Physical', 110000, 15],
            ['Office Technology & Executive Secretarial Skills', 'Federal Training Centre (FTC), Ilorin', 'Administration', 'Federal Training Centre, Ilorin', 'Physical', 65000, 15],
            ['Performance Management System (PMS) Implementation', 'Office of the Head of the Civil Service of the Federation', 'Performance', 'OHCSF Conference Hall, Federal Secretariat, Abuja', 'Physical', 0, 15],
            ['Ethics, Integrity & Anti-Corruption in the Public Service', 'Independent Corrupt Practices Commission (ICPC)', 'Ethics', 'ICPC Academy (ACAN), Keffi', 'Physical', 90000, 15],
            ['Gender Mainstreaming & Inclusion in Public Service', 'Federal Ministry of Women Affairs', 'Inclusion', 'Virtual (Zoom)', 'Virtual', 20000, 15],
            ['Project Management Professional Bootcamp', 'Federal Training Centre (FTC), Lagos', 'Project Management', 'Federal Training Centre, Ikoyi, Lagos', 'Physical', 210000, 15],
            ['Pre-Retirement Planning & Contributory Pension Scheme', 'National Pension Commission (PenCom)', 'Welfare', 'PenCom Auditorium, Wuse, Abuja', 'Physical', 0, 15],
        ];
        $offsets = [-330, -290, -250, -210, -170, -130, -95, -60, -35, -14, -3, 0, 12, 30, 55, 80, 120, 160];
        foreach ($catalogue as $i => [$title, $provider, $category, $venue, $mode, $cost]) {
            $start = now()->addDays($offsets[$i]);
            while ($start->isWeekend()) {
                $start->addDay();
            }
            $end = $start->copy()->addWeekdays(mt_rand(3, 9));
            $status = $end->isPast() ? 'Completed' : ($start->isPast() || $start->isToday() ? 'Ongoing' : 'Planned');
            $capacity = $mode === 'Virtual' ? 80 : mt_rand(25, 45);
            $id = DB::table('trainings')->insertGetId([
                'title' => $title, 'provider' => $provider, 'category' => $category, 'venue' => $venue, 'mode' => $mode,
                'start_date' => $start->toDateString(), 'end_date' => $end->toDateString(), 'capacity' => $capacity, 'cost_per_head' => $cost,
                'description' => "{$title}, delivered by {$provider}. Nominations are made through the Director (Human Resource Management) of each MDA.",
                'status' => $status, 'created_at' => $start->copy()->subDays(45), 'updated_at' => now(),
            ]);
            $take = $status === 'Planned' ? mt_rand(6, (int) ($capacity * 0.7)) : mt_rand((int) ($capacity * 0.6), $capacity);
            $rows = [];
            foreach ($this->employees->random(min($take, $capacity)) as $e) {
                $pStatus = match ($status) { 'Completed' => mt_rand(1, 100) <= 92 ? 'Completed' : 'Absent', 'Ongoing' => 'Attending', default => 'Nominated' };
                $rows[] = [
                    'training_id' => $id, 'employee_id' => $e->id, 'status' => $pStatus,
                    'score' => $pStatus === 'Completed' ? mt_rand(58, 98) : null,
                    'certificate_no' => $pStatus === 'Completed' ? sprintf('OHCSF/TRN/%d/%05d', $end->year, $id * 100 + count($rows)) : null,
                    'created_at' => now(), 'updated_at' => now(),
                ];
            }
            DB::table('training_participants')->insert($rows);
        }
    }

    private function promotions(): void
    {
        $grades = DB::table('grade_levels')->orderBy('level')->get();
        $next = [];
        foreach ($grades as $i => $g) {
            $next[$g->id] = $grades[$i + 1]->id ?? null;
        }
        $levelOf = $grades->pluck('level', 'id');
        $designations = DB::table('designations')->get();
        $rows = [];
        foreach ($this->employees->filter(fn ($e) => $next[$e->grade_level_id])->random(150) as $i => $e) {
            $year = $i % 3 === 0 ? now()->year - 1 : now()->year;
            $status = $year < now()->year ? $this->weighted(['Approved' => 75, 'Deferred' => 15, 'Rejected' => 10]) : $this->weighted(['Pending' => 70, 'Approved' => 20, 'Deferred' => 10]);
            $to = $next[$e->grade_level_id];
            $exam = mt_rand(38, 92);
            $rows[] = [
                'employee_id' => $e->id, 'year' => $year,
                // Approved promotions already happened: the officer moved from the grade below to the current one.
                'from_grade_level_id' => $status === 'Approved' ? (array_search($e->grade_level_id, $next, true) ?: $e->grade_level_id) : $e->grade_level_id,
                'to_grade_level_id' => $status === 'Approved' ? $e->grade_level_id : $to,
                'to_designation_id' => $designations->where('cadre_id', $e->cadre_id)->where('grade_level', $levelOf[$to])->first()?->id,
                'exam_score' => $levelOf[$e->grade_level_id] >= 6 ? $exam : null,
                'aper_score' => mt_rand(55, 96),
                'status' => $status,
                'effective_date' => "{$year}-01-01",
                'approved_by' => $status === 'Pending' ? null : $this->users['permanent_secretary'],
                'decided_at' => $status === 'Pending' ? null : Carbon::create($year, mt_rand(6, 11), mt_rand(1, 28)),
                'remarks' => match ($status) { 'Deferred' => 'Deferred: officer did not meet the 60% pass mark in the promotion examination.', 'Rejected' => 'Not recommended by the Senior Staff Committee.', 'Approved' => 'Recommended by the Federal Civil Service Commission.', default => null },
                'created_at' => Carbon::create($year, 3, mt_rand(1, 28)), 'updated_at' => now(),
            ];
        }
        DB::table('promotions')->insert($rows);
    }

    private function appraisals(): void
    {
        $byMinistry = $this->employees->groupBy('ministry_id');
        $comments = [
            'Outstanding' => 'An exceptional officer who consistently exceeds targets. Strongly recommended for accelerated promotion.',
            'Excellent' => 'Highly dependable and resourceful; demonstrates strong initiative.',
            'Very Good' => 'Diligent officer with good working relationships. Should take on more leadership tasks.',
            'Good' => 'Satisfactory performance. Needs to improve on timeliness of reports.',
            'Fair' => 'Performance is below expectations in some areas; recommended for training.',
            'Poor' => 'Performance is unsatisfactory. Counselled and placed on a performance improvement plan.',
        ];
        $rows = [];
        foreach ([now()->year - 2, now()->year - 1] as $year) {
            foreach ($this->employees->random((int) ($this->employees->count() * 0.75)) as $e) {
                $base = mt_rand(2, 5);
                $s = array_map(fn () => max(1, min(5, $base + mt_rand(-1, 1))), range(1, 6));
                $total = (int) round(array_sum($s) / 30 * 100);
                $rating = AppraisalController::rating($total);
                $appraiser = $byMinistry[$e->ministry_id]->where('id', '!=', $e->id)->sortByDesc('grade_level_id')->take(5)->random();
                $rows[] = [
                    'employee_id' => $e->id, 'appraiser_id' => $appraiser->id, 'year' => $year,
                    'job_knowledge' => $s[0], 'quality_of_work' => $s[1], 'punctuality' => $s[2], 'initiative' => $s[3], 'communication' => $s[4], 'leadership' => $s[5],
                    'total_score' => $total, 'rating' => $rating, 'comments' => $comments[$rating],
                    'status' => $year === now()->year - 1 && mt_rand(1, 4) === 1 ? 'Submitted' : 'Countersigned',
                    'created_at' => Carbon::create($year + 1, mt_rand(1, 3), mt_rand(1, 28)), 'updated_at' => now(),
                ];
            }
        }
        foreach (array_chunk($rows, 300) as $chunk) {
            DB::table('appraisals')->insert($chunk);
        }
    }

    private function circulars(): void
    {
        $y = now()->year;
        $items = [
            ['HCSF/SPSO/ODD/PMS/%d/01', 'Implementation of the Performance Management System (PMS) across MDAs', 'Circular', 'Important', 5, "All Permanent Secretaries and Heads of Extra-Ministerial Departments are hereby informed that the Performance Management System (PMS) shall be fully implemented across all MDAs with effect from the next appraisal cycle.\n\nMDAs are to ensure that Key Result Areas (KRAs) are cascaded to all officers and that performance contracts are signed at the Directorate level. Quarterly performance reviews shall be conducted and reports forwarded to this Office.\n\nStrict compliance is enjoined."],
            ['HCSF/CMO/PROM/%d/T/12', "{$y} Promotion Examination Timetable (GL 06 – 17)", 'Circular', 'Urgent', 12, "The {$y} promotion examinations for officers on Grade Levels 06 to 17 shall hold at designated centres in Abuja, Lagos, Kaduna, Enugu, Ibadan, Port Harcourt and Maiduguri.\n\nEligible officers are to complete the online registration on or before the deadline. Officers must present their staff ID cards and examination slips at the centres. The pass mark remains 60%."],
            ['HCSF/CSO/ICT/%d/04', 'Mandatory Migration to the 1Gov Cloud Enterprise Content Management (ECM) Platform', 'Circular', 'Important', 20, "In furtherance of the digitalisation pillar of the Federal Civil Service Strategy and Implementation Plan (FCSSIP 25), all MDAs are directed to complete the migration of registry files to the ECM platform.\n\nMDAs are to nominate ECM desk officers and ensure all new correspondence is processed electronically. Paper-based file movement is to be discontinued except where expressly approved."],
            ['HCSF/SWO/APER/%d/02', 'Release of Annual Performance Evaluation Report (APER) Forms', 'Memo', 'Normal', 34, "APER forms for the review period are now available on the DEMS portal. Reporting officers are to complete evaluations and submit for countersigning within six weeks.\n\nOfficers without an APER for the period will not be considered in the next promotion exercise."],
            ['HCSF/CSO/IPPIS/%d/09', 'Biometric Re-Verification of Officers on the IPPIS Platform', 'Circular', 'Urgent', 41, "All officers are required to undergo biometric re-verification on the Integrated Personnel and Payroll Information System (IPPIS). Officers who fail to verify within the stipulated window risk exclusion from the payroll.\n\nVerification centres will be open at the Federal Secretariat, Phase I and II, from 9:00am to 4:00pm on working days."],
            ['HCSF/SSO/WEL/%d/03', 'OHCSF Wellness Week & Free Medical Screening', 'Event', 'Normal', 7, "The Office of the Head of the Civil Service of the Federation will hold its annual Wellness Week at the Federal Secretariat Complex. Activities include free medical screening (blood pressure, blood sugar, eye tests), a fitness walk and health talks.\n\nAll officers are encouraged to participate."],
            ['HCSF/CMO/RET/%d/06', 'Notification of Retirement: Officers Attaining 60 Years of Age or 35 Years of Service', 'Memo', 'Important', 55, "MDAs are reminded that officers who attain the age of 60 years or 35 years of pensionable service, whichever comes first, are to proceed on mandatory retirement.\n\nHR Departments are to issue three-month pre-retirement notices and ensure Retirement Benefit Bond documentation is forwarded to PenCom promptly."],
            ['HCSF/SPSO/DIV/%d/11', 'Federal Civil Service Innovation Challenge — Call for Entries', 'Announcement', 'Normal', 64, "The Federal Civil Service Innovation Challenge invites officers to submit innovative ideas that improve service delivery and efficiency. Shortlisted entries will be showcased during Civil Service Week, and winners will receive awards and recognition."],
            ['HCSF/CSO/HOL/%d/01', 'Public Holiday: Christmas and Boxing Day', 'Announcement', 'Normal', 2, "The Federal Government has declared Thursday 25th and Friday 26th December as public holidays to mark Christmas and Boxing Day. Officers on essential duties are to make adequate arrangements."],
            ['HCSF/SPSO/TRN/%d/05', 'Nomination of Officers for the Leadership Development Programme at ASCON', 'Memo', 'Normal', 80, "MDAs are requested to nominate Directors and Deputy Directors for the Leadership Development Programme at the Administrative Staff College of Nigeria (ASCON), Topo-Badagry. Nominations should reach the Career Management Office within two weeks."],
            ['HCSF/CMO/DISC/%d/02', 'Strict Compliance with Official Working Hours', 'Circular', 'Important', 96, "Officers are reminded that official working hours are 8:00am to 4:00pm, Monday to Friday. Heads of Departments are to monitor attendance registers and report persistent lateness or absenteeism for appropriate disciplinary action in line with the Public Service Rules."],
            ['HCSF/SPSO/GEN/%d/08', 'Civil Service Week: Programme of Events', 'Event', 'Normal', 150, "The Civil Service Week will feature a Public Service Lecture, the Merit Award ceremony, an inter-ministerial sports competition and the Civil Service Day Service of Thanksgiving / Jumu'at prayers. All officers are encouraged to attend."],
        ];
        $rows = [];
        foreach ($items as $i => [$ref, $title, $cat, $prio, $daysAgo, $body]) {
            $rows[] = [
                'ref_no' => sprintf($ref, 600 + $i * 7), 'title' => $title, 'body' => $body, 'category' => $cat, 'priority' => $prio,
                'published_at' => now()->subDays($daysAgo)->setTime(mt_rand(8, 15), mt_rand(0, 59)),
                'author_id' => $this->users[$i % 2 ? 'hocsf' : 'permanent_secretary'],
                'created_at' => now()->subDays($daysAgo), 'updated_at' => now()->subDays($daysAgo),
            ];
        }
        DB::table('circulars')->insert($rows);
    }

    private function activity(): void
    {
        $names = User::pluck('name', 'id');
        $events = [
            ['login', 'User', null, '%s signed in'],
            ['created', 'Deployment', 'deployments', 'Created a re-deployment for an officer'],
            ['created', 'ReportingLog', 'reporting_logs', 'Logged officer reporting via QR scan'],
            ['created', 'Biometric', 'biometrics', 'Captured officer biometrics'],
            ['updated', 'LeaveRequest', 'leave_requests', 'Approved a leave request'],
            ['created', 'Employee', 'employees', 'Created Employee record'],
            ['updated', 'Promotion', 'promotions', 'Approved a promotion'],
            ['created', 'Circular', 'circulars', 'Published a circular'],
            ['updated', 'Employee', 'employees', 'Updated Employee record'],
            ['created', 'Training', 'trainings', 'Nominated officers for training'],
        ];
        $rows = [];
        for ($i = 0; $i < 60; $i++) {
            [$action, $type, $table, $desc] = $events[array_rand($events)];
            $userId = array_rand($names->all());
            $at = now()->subMinutes(mt_rand(5, 60 * 24 * 21));
            $rows[] = [
                'user_id' => $userId, 'action' => $action, 'subject_type' => $type,
                'subject_id' => $table ? DB::table($table)->inRandomOrder()->value('id') : $userId,
                'description' => sprintf($desc, $names[$userId]), 'ip_address' => '10.10.'.mt_rand(1, 20).'.'.mt_rand(2, 250),
                'created_at' => $at, 'updated_at' => $at,
            ];
        }
        DB::table('activity_logs')->insert($rows);
    }

    private function weighted(array $weights): string
    {
        $r = mt_rand(1, array_sum($weights));
        foreach ($weights as $k => $w) {
            if (($r -= $w) <= 0) {
                return $k;
            }
        }

        return array_key_first($weights);
    }
}
