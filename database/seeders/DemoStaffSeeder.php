<?php

namespace Database\Seeders;

use App\Models\User;
use Database\Seeders\Support\NigerianData as N;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Generates a fictional nominal roll that looks like the Federal Civil Service:
 * names consistent with state of origin, grade-level pyramid, cadre/designation
 * consistency, realistic ages and service years, and a retirement pipeline.
 */
class DemoStaffSeeder extends Seeder
{
    public const STAFF_COUNT = 640;

    private array $states, $lgasByState, $ministries, $deptsByMinistry, $unitsByDept, $cadres, $designations, $grades;

    private array $used = ['phone' => [], 'nin' => [], 'ippis' => [], 'email' => [], 'file' => []];

    private array $photos = ['Male' => [], 'Female' => []];

    public function run(): void
    {
        mt_srand(20261212);
        $this->loadReference();
        $this->loadPhotos();

        $rows = [];

        // Officers who own the demo login accounts (all in OHCSF).
        $named = [
            'super_admin' => ['Mr', 'Ibrahim', 'Tijjani', 'Danjuma', 'Male', 'ICT', 14, 16, 'hausa'],
            'hocsf' => ['Dr', 'Folasade', 'Abimbola', 'Ogunleye', 'Female', 'ADM', 17, 33, 'yoruba'],
            'permanent_secretary' => ['Mr', 'Chukwuemeka', 'Obinna', 'Nwachukwu', 'Male', 'ADM', 17, 31, 'igbo'],
            'director' => ['Mrs', 'Hadiza', 'Rakiya', 'Bello', 'Female', 'ADM', 17, 27, 'hausa'],
            'hr_officer' => ['Mr', 'Terver', 'Joshua', 'Iorver', 'Male', 'ADM', 12, 11, 'middlebelt'],
            'staff' => ['Miss', 'Ebiere', 'Tamara', 'Briggs', 'Female', 'EXO', 8, 4, 'southsouth'],
        ];
        $groupState = ['hausa' => 'Kano', 'yoruba' => 'Ogun', 'igbo' => 'Anambra', 'middlebelt' => 'Benue', 'southsouth' => 'Rivers'];
        foreach ($named as $role => [$title, $first, $middle, $last, $gender, $cadre, $gl, $service, $group]) {
            $rows[$role] = $this->makeEmployee([
                'ministry_id' => 1, 'title' => $title, 'first_name' => $first, 'middle_name' => $middle, 'last_name' => $last,
                'gender' => $gender, 'cadre' => $cadre, 'gl' => $gl, 'service' => $service,
                'state' => collect($this->states)->firstWhere('name', $groupState[$group]),
            ]);
        }

        $weights = $this->ministryWeights();
        for ($i = count($rows); $i < self::STAFF_COUNT; $i++) {
            $rows[] = $this->makeEmployee(['ministry_id' => $this->weighted($weights)]);
        }

        $ids = [];
        foreach ($rows as $key => $row) {
            $ids[$key] = DB::table('employees')->insertGetId($row);
        }

        $roleNames = [
            'super_admin' => 'admin@ohcsf.gov.ng', 'hocsf' => 'hos@ohcsf.gov.ng', 'permanent_secretary' => 'ps@ohcsf.gov.ng',
            'director' => 'director@ohcsf.gov.ng', 'hr_officer' => 'hr@ohcsf.gov.ng', 'staff' => 'staff@ohcsf.gov.ng',
        ];
        foreach ($roleNames as $role => $email) {
            $e = $rows[$role];
            User::create([
                'name' => "{$e['title']} {$e['first_name']} {$e['last_name']}",
                'email' => $email, 'password' => Hash::make('password'), 'role' => $role,
                'employee_id' => $ids[$role], 'ministry_id' => 1, 'is_active' => true,
            ]);
        }
    }

    private function loadReference(): void
    {
        $this->states = DB::table('states')->get()->map(fn ($s) => (array) $s)->all();
        $this->lgasByState = DB::table('lgas')->get()->groupBy('state_id')->map(fn ($g) => $g->all())->all();
        $this->ministries = DB::table('ministries')->get()->keyBy('id')->all();
        $this->deptsByMinistry = DB::table('departments')->get()->groupBy('ministry_id')->all();
        $this->unitsByDept = DB::table('units')->get()->groupBy('department_id')->all();
        $this->cadres = DB::table('cadres')->get()->keyBy('code')->all();
        $this->designations = DB::table('designations')->get()->groupBy('cadre_id')->all();
        $this->grades = DB::table('grade_levels')->get()->keyBy('level')->all();
    }

    /** Optional real passport photos: public/staff-photos/{male,female}/*.jpg|png|webp */
    private function loadPhotos(): void
    {
        foreach (['Male' => 'male', 'Female' => 'female'] as $g => $dir) {
            $path = public_path("staff-photos/{$dir}");
            if (File::isDirectory($path)) {
                $this->photos[$g] = collect(File::files($path))
                    ->filter(fn ($f) => in_array(strtolower($f->getExtension()), ['jpg', 'jpeg', 'png', 'webp']))
                    ->map(fn ($f) => "staff-photos/{$dir}/".$f->getFilename())->sort()->values()->all();
            }
        }
    }

    private function ministryWeights(): array
    {
        $w = [];
        foreach ($this->ministries as $id => $m) {
            $w[$id] = match ($m->acronym) {
                'OHCSF' => 120, 'FMF', 'FMHSW', 'FME', 'FMW', 'FMAFS', 'FMOJ', 'FMI', 'MFA' => 22, default => 10,
            };
        }

        return $w;
    }

    private function makeEmployee(array $o): array
    {
        $state = $o['state'] ?? $this->states[array_rand($this->states)];
        $zone = (int) $state['geopolitical_zone_id'];
        $group = N::groupForState($state['name'], $zone);
        $gender = $o['gender'] ?? (mt_rand(1, 100) <= 57 ? 'Male' : 'Female');
        $pool = N::NAMES[$group];
        $first = $o['first_name'] ?? $this->pick($pool[strtolower($gender)]);
        $middle = array_key_exists('middle_name', $o) ? $o['middle_name'] : (mt_rand(1, 10) <= 7 ? $this->pick($pool[strtolower($gender)], $first) : null);
        $last = $o['last_name'] ?? $this->pick($pool['surname']);

        $gl = $o['gl'] ?? $this->weighted([1 => 2, 2 => 2, 3 => 4, 4 => 5, 5 => 5, 6 => 6, 7 => 8, 8 => 9, 9 => 8, 10 => 8, 12 => 9, 13 => 8, 14 => 7, 15 => 5, 16 => 3, 17 => 2]);
        $cadreCode = $o['cadre'] ?? $this->pickCadre($gl);
        $cadre = $this->cadres[$cadreCode];
        $designation = collect($this->designations[$cadre->id])->where('grade_level', '<=', $gl)->sortByDesc('grade_level')->first()
            ?? collect($this->designations[$cadre->id])->sortBy('grade_level')->first();

        // Service history
        [$minS, $maxS] = match (true) {
            $gl <= 3 => [2, 20], $gl <= 6 => [3, 22], $gl === 7 => [2, 8], $gl === 8 => [1, 6], $gl === 9 => [3, 9], $gl === 10 => [5, 12],
            $gl === 12 => [8, 16], $gl === 13 => [11, 19], $gl === 14 => [14, 23], $gl === 15 => [18, 27], $gl === 16 => [21, 30], default => [24, 33],
        };
        $service = $o['service'] ?? mt_rand($minS, $maxS);
        $firstAppt = now()->subYears($service)->subDays(mt_rand(0, 330));
        $entryAge = $gl >= 7 ? mt_rand(22, 31) : mt_rand(18, 27);
        $dob = $firstAppt->copy()->subYears($entryAge)->subDays(mt_rand(0, 360));

        // Keep everyone in service; push a few senior officers close to the statutory exit.
        $retire = $dob->copy()->addYears(60)->min($firstAppt->copy()->addYears(35));
        if ($retire->isPast()) {
            $dob = now()->subYears(59)->subDays(mt_rand(0, 300));
            $firstAppt = $dob->copy()->addYears(mt_rand(26, 30));
        } elseif (! isset($o['service']) && $gl >= 12 && mt_rand(1, 100) <= 9) {
            $dob = now()->subYears(60)->addDays(mt_rand(20, 900));
        }

        $presentAppt = Carbon::parse(max($firstAppt->timestamp, now()->subYears(mt_rand(0, 4))->subDays(mt_rand(0, 300))->timestamp));
        $age = $dob->age;
        $married = $age >= 28 ? mt_rand(1, 100) <= 82 : mt_rand(1, 100) <= 30;
        $marital = $married ? 'Married' : ($age > 45 ? $this->pick(['Widowed', 'Divorced', 'Single']) : 'Single');

        $religion = match ($group) {
            'hausa' => mt_rand(1, 100) <= 95 ? 'Islam' : 'Christianity',
            'yoruba' => mt_rand(1, 100) <= 45 ? 'Islam' : 'Christianity',
            'middlebelt' => mt_rand(1, 100) <= 70 ? 'Christianity' : 'Islam',
            default => 'Christianity',
        };
        $title = $o['title'] ?? $this->title($gender, $marital, $cadreCode, $gl, $religion, $group);

        $ministry = $this->ministries[$o['ministry_id']];
        [$deptId, $unitId] = $this->placement($o['ministry_id'], $cadreCode);
        $lga = $this->pick($this->lgasByState[$state['id']]);
        $domain = strtolower($ministry->acronym).'.gov.ng';
        $status = mt_rand(1, 1000) <= 20 ? 'Seconded' : (mt_rand(1, 1000) <= 6 ? 'Suspended' : 'Active');
        $spouseGroup = N::NAMES[$group];

        return [
            'file_no' => $this->unique('file', fn () => strtoupper($ministry->acronym).'/P/'.mt_rand(10000, 99999)),
            'ippis_no' => $this->unique('ippis', fn () => (string) mt_rand(100000, 999999)),
            'title' => $title, 'first_name' => $first, 'middle_name' => $middle, 'last_name' => $last,
            'gender' => $gender, 'date_of_birth' => $dob->toDateString(), 'marital_status' => $marital, 'religion' => $religion,
            'phone' => $this->unique('phone', fn () => $this->pick(N::PHONE_PREFIXES).str_pad((string) mt_rand(0, 9999999), 7, '0', STR_PAD_LEFT)),
            'email' => $this->unique('email', fn ($n) => Str::lower(Str::ascii(str_replace(["'", ' '], '', $first).'.'.str_replace(["'", ' '], '', $last))).($n ?: '').'@'.$domain),
            'nin' => $this->unique('nin', fn () => mt_rand(1, 9).str_pad((string) mt_rand(0, 9999999999), 10, '0', STR_PAD_LEFT)),
            'bvn' => '22'.str_pad((string) mt_rand(0, 999999999), 9, '0', STR_PAD_LEFT),
            'residential_address' => 'No. '.mt_rand(1, 120).', '.$this->pick(N::ABUJA_STREETS).', '.$this->pick(N::ABUJA_DISTRICTS).', FCT Abuja',
            'permanent_address' => mt_rand(1, 60).' '.$this->pick($pool['surname']).' Street, '.$lga->name.', '.$state['name'].($state['name'] === 'FCT' ? '' : ' State'),
            'state_id' => $state['id'], 'lga_id' => $lga->id,
            'ministry_id' => $o['ministry_id'], 'department_id' => $deptId, 'unit_id' => $unitId,
            'cadre_id' => $cadre->id, 'designation_id' => $designation->id, 'grade_level_id' => $this->grades[$gl]->id,
            'step' => mt_rand(1, 9),
            'date_of_first_appointment' => $firstAppt->toDateString(),
            'date_of_present_appointment' => $presentAppt->toDateString(),
            'date_of_confirmation' => $firstAppt->copy()->addYears(2)->toDateString(),
            ...$this->qualifications($cadreCode, $gl, $dob),
            'employment_status' => $status,
            'photo' => $this->nextPhoto($gender),
            'bank_name' => $group === 'hausa' && mt_rand(1, 5) === 1 ? 'Jaiz Bank' : $this->pick(N::BANKS),
            'next_of_kin_name' => $married
                ? $this->pick($spouseGroup[$gender === 'Male' ? 'female' : 'male']).' '.$last
                : $this->pick($spouseGroup['male']).' '.$last,
            'next_of_kin_relationship' => $married ? ($gender === 'Male' ? 'Wife' : 'Husband') : $this->pick(['Father', 'Brother', 'Mother', 'Sister']),
            'next_of_kin_phone' => $this->pick(N::PHONE_PREFIXES).str_pad((string) mt_rand(0, 9999999), 7, '0', STR_PAD_LEFT),
            'created_at' => now(), 'updated_at' => now(),
        ];
    }

    private function pickCadre(int $gl): string
    {
        if ($gl <= 4) {
            return 'GEN';
        }
        if ($gl === 5) {
            return mt_rand(0, 1) ? 'GEN' : 'SEC';
        }
        if ($gl <= 7) {
            return mt_rand(1, 3) === 1 ? 'SEC' : 'EXO';
        }
        $w = ['ADM' => 25, 'EXO' => 12, 'ACC' => 10, 'AUD' => 4, 'ICT' => 7, 'ENG' => 6, 'MED' => 4, 'LEG' => 4, 'STA' => 6, 'PRO' => 5, 'INF' => 4, 'SEC' => 6];
        if ($gl >= 15) {
            unset($w['EXO'], $w['SEC']);
            if ($gl === 17) {
                unset($w['AUD'], $w['INF']);
            }
        }

        return $this->weighted($w);
    }

    private function placement(int $ministryId, string $cadre): array
    {
        $depts = collect($this->deptsByMinistry[$ministryId]);
        $byName = fn (string $n) => $depts->first(fn ($d) => str_starts_with($d->name, $n));
        $dept = match ($cadre) {
            'ACC' => $byName('Finance'), 'LEG' => $byName('Legal'), 'STA' => $byName('Planning'), 'PRO' => $byName('Procurement'),
            'GEN' => $byName('General Services'), 'AUD', 'ICT', 'INF' => $byName('Special Duties'),
            'ENG', 'MED' => $depts->where('is_technical', true)->values()->get(0) ?? $byName('General Services'),
            default => mt_rand(1, 3) === 1 ? $byName('Human Resource') : $depts->random(),
        } ?? $depts->first();

        $units = collect($this->unitsByDept[$dept->id] ?? []);
        $unit = match ($cadre) {
            'AUD' => $units->firstWhere('name', 'Internal Audit'), 'ICT' => $units->firstWhere('name', 'ICT Unit'),
            'INF' => $units->firstWhere('name', 'Press & Public Relations'), default => null,
        } ?? ($units->isNotEmpty() ? $units->random() : null);

        return [$dept->id, $unit?->id];
    }

    private function title(string $gender, string $marital, string $cadre, int $gl, string $religion, string $group): string
    {
        if ($cadre === 'MED' && $gl >= 10) {
            return 'Dr';
        }
        if ($cadre === 'LEG') {
            return 'Barr';
        }
        if ($cadre === 'ENG') {
            return 'Engr';
        }
        if ($gl >= 15 && mt_rand(1, 100) <= 12) {
            return 'Dr';
        }
        if ($religion === 'Islam' && $gl >= 12 && in_array($group, ['hausa', 'yoruba'], true) && mt_rand(1, 100) <= 30) {
            return $gender === 'Male' ? 'Alhaji' : 'Hajiya';
        }
        if ($gender === 'Male') {
            return 'Mr';
        }

        return in_array($marital, ['Married', 'Widowed'], true) ? 'Mrs' : 'Miss';
    }

    private function qualifications(string $cadre, int $gl, Carbon $dob): array
    {
        $course = $this->pick(N::COURSES[$cadre]);
        $gradYear = $dob->year + mt_rand(21, 25);
        $isGraduate = ! str_starts_with($course, 'HND') && ! str_starts_with($course, 'OND') && $cadre !== 'GEN';
        $list = [[
            'qualification' => $course,
            'institution' => $cadre === 'GEN' ? 'Government Secondary School' : ($isGraduate ? $this->pick(N::UNIVERSITIES) : $this->pick(N::POLYTECHNICS)),
            'year' => $cadre === 'GEN' ? $dob->year + 17 : $gradYear,
        ]];
        $highest = $course;
        if ($gl >= 12 && mt_rand(1, 100) <= 55) {
            $pg = $this->pick(['M.Sc. Public Administration', 'Master of Public Administration (MPA)', 'MBA', 'M.Sc. Public Policy', 'M.Sc. Human Resource Management', 'PGD Management']);
            $list[] = ['qualification' => $pg, 'institution' => $this->pick(N::UNIVERSITIES), 'year' => min(now()->year - 1, $gradYear + mt_rand(5, 14))];
            $highest = $pg;
        }
        if ($gl >= 15 && mt_rand(1, 100) <= 12) {
            $list[] = ['qualification' => 'Ph.D. Public Administration', 'institution' => $this->pick(N::UNIVERSITIES), 'year' => min(now()->year - 1, $gradYear + mt_rand(12, 20))];
            $highest = 'Ph.D. Public Administration';
        }
        if (in_array($cadre, ['ACC', 'AUD'], true) && $gl >= 10) {
            $list[] = ['qualification' => 'ACA (ICAN)', 'institution' => 'Institute of Chartered Accountants of Nigeria', 'year' => $gradYear + mt_rand(2, 6)];
        }

        return ['highest_qualification' => $highest, 'qualifications' => json_encode($list)];
    }

    private function nextPhoto(string $gender): ?string
    {
        static $idx = ['Male' => 0, 'Female' => 0];
        $list = $this->photos[$gender];

        return $list ? $list[$idx[$gender]++ % count($list)] : null;
    }

    private function unique(string $key, callable $make): string
    {
        for ($n = 0; ; $n++) {
            $v = $make($n);
            if (! isset($this->used[$key][$v])) {
                $this->used[$key][$v] = true;

                return $v;
            }
        }
    }

    private function pick(array $items, mixed $except = null): mixed
    {
        do {
            $v = $items[array_rand($items)];
        } while ($except !== null && $v === $except && count($items) > 1);

        return $v;
    }

    private function weighted(array $weights): int|string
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
