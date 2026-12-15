<?php

namespace Database\Seeders;

use Database\Seeders\Support\NigerianData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ReferenceDataSeeder extends Seeder
{
    /** acronym, sector for each ministry (same order as database/data/ministries_raw.json). */
    private const MINISTRY_META = [
        ['OHCSF', 'Public Service'], ['FMMSD', 'Mines & Steel'], ['FMWRS', 'Water Resources'], ['FMHUD', 'Housing'],
        ['FMEnv', 'Environment'], ['FMOJ', 'Justice'], ['FMW', 'Infrastructure'], ['FME', 'Education'],
        ['FMBEP', 'Economy & Planning'], ['FMHSW', 'Health'], ['MSMD', 'Mines & Steel'], ['FMMBE', 'Marine & Blue Economy'],
        ['FMHAPA', 'Humanitarian'], ['FMSD', 'Youth & Sports'], ['FMACCE', 'Culture & Tourism'], ['FMINO', 'Information'],
        ['FMWA', 'Women Affairs'], ['FMF', 'Finance'], ['FMIC', 'Information'], ['MPR', 'Petroleum'],
        ['FMYD', 'Youth & Sports'], ['FMP', 'Power'], ['FMA', 'Aviation'], ['FMT', 'Transport'],
        ['FMSTI', 'Science & Technology'], ['FMLE', 'Labour'], ['FMITI', 'Trade & Investment'], ['FMAFS', 'Agriculture'],
        ['FMI', 'Interior'], ['FMCIDE', 'Communications'], ['MFA', 'Foreign Affairs'], ['MOD', 'Defence'],
    ];

    /** Departments found in every MDA, with their units. */
    private const COMMON_DEPARTMENTS = [
        ['Human Resource Management', 'DAR', ['Appointments, Promotion & Discipline', 'Training & Staff Welfare', 'Records & Nominal Roll']],
        ['Finance and Accounts', 'F&A', ['Payroll (IPPIS)', 'Final Accounts', 'Budget & Expenditure Control']],
        ['Planning, Research and Statistics', 'PRS', ['Policy Analysis', 'Data & Statistics', 'Monitoring & Evaluation']],
        ['Reform Coordination and Service Improvement', 'RCSI', ['SERVICOM', 'Innovation & Digitalisation']],
        ['Procurement', 'PROC', ['Contracts', 'Stores']],
        ['General Services', 'GS', ['Transport', 'Maintenance', 'Protocol']],
        ['Legal Services', 'LS', ['Litigation', 'Advisory & Drafting']],
        ['Special Duties', 'SD', ['ICT Unit', 'Internal Audit', 'Press & Public Relations', 'Anti-Corruption & Transparency Unit']],
    ];

    /** Technical departments for specific sectors. */
    private const TECHNICAL = [
        'Public Service' => ['Career Management Office', 'Service Policies and Strategies Office', 'Common Services Office', 'Special Services Office', 'Service Welfare Office', 'Employee Mobility'],
        'Health' => ['Hospital Services', 'Public Health', 'Family Health', 'Food & Drug Services'],
        'Education' => ['Basic & Secondary Education', 'Tertiary Education', 'Technology & Science Education'],
        'Infrastructure' => ['Highways (Construction & Rehabilitation)', 'Engineering Services', 'Bridges & Design'],
        'Finance' => ['Home Finance', 'Revenue & Investment', 'Economic Policy'],
        'Agriculture' => ['Agricultural Extension Services', 'Fisheries & Aquaculture', 'Livestock Development', 'Food & Strategic Reserve'],
        'Justice' => ['Public Prosecution', 'Civil Litigation', 'Legal Drafting'],
        'Power' => ['Transmission', 'Renewable & Rural Power Access'],
        'Interior' => ['Citizenship & Business', 'Fire Services Coordination'],
        'Foreign Affairs' => ['Africa Affairs', 'Consular & Migration', 'Protocol'],
    ];

    /** [code, name, designation per grade level]. */
    private const CADRES = [
        ['GEN', 'General Services', [1 => 'Office Assistant', 2 => 'Senior Office Assistant', 3 => 'Driver', 4 => 'Clerical Officer', 5 => 'Senior Clerical Officer']],
        ['ADM', 'Administrative Officer', [8 => 'Administrative Officer II', 9 => 'Administrative Officer I', 10 => 'Senior Administrative Officer', 12 => 'Principal Administrative Officer', 13 => 'Assistant Chief Administrative Officer', 14 => 'Chief Administrative Officer', 15 => 'Assistant Director (Administration)', 16 => 'Deputy Director (Administration)', 17 => 'Director (Human Resource Management)']],
        ['EXO', 'Executive Officer (General Duties)', [6 => 'Assistant Executive Officer', 7 => 'Executive Officer', 8 => 'Higher Executive Officer', 9 => 'Senior Executive Officer', 10 => 'Principal Executive Officer II', 12 => 'Principal Executive Officer I', 13 => 'Assistant Chief Executive Officer', 14 => 'Chief Executive Officer']],
        ['SEC', 'Secretarial', [5 => 'Secretarial Assistant III', 6 => 'Secretarial Assistant II', 7 => 'Secretarial Assistant I', 8 => 'Senior Secretarial Assistant', 9 => 'Personal Secretary II', 10 => 'Personal Secretary I', 12 => 'Senior Personal Secretary', 13 => 'Principal Confidential Secretary', 14 => 'Chief Confidential Secretary']],
        ['ACC', 'Accountant', [8 => 'Accountant II', 9 => 'Accountant I', 10 => 'Senior Accountant', 12 => 'Principal Accountant', 13 => 'Assistant Chief Accountant', 14 => 'Chief Accountant', 15 => 'Assistant Director (Finance & Accounts)', 16 => 'Deputy Director (Finance & Accounts)', 17 => 'Director (Finance & Accounts)']],
        ['AUD', 'Auditor', [8 => 'Auditor II', 9 => 'Auditor I', 10 => 'Senior Auditor', 12 => 'Principal Auditor', 13 => 'Assistant Chief Auditor', 14 => 'Chief Auditor', 15 => 'Assistant Director (Internal Audit)', 16 => 'Deputy Director (Internal Audit)']],
        ['ICT', 'Computer Programmer / Analyst', [8 => 'Programme Analyst II', 9 => 'Programme Analyst I', 10 => 'Senior Programme Analyst', 12 => 'Principal Programme Analyst', 13 => 'Assistant Chief Programme Analyst', 14 => 'Chief Programme Analyst', 15 => 'Assistant Director (ICT)', 16 => 'Deputy Director (ICT)', 17 => 'Director (ICT)']],
        ['ENG', 'Engineer', [8 => 'Engineer II', 9 => 'Engineer I', 10 => 'Senior Engineer', 12 => 'Principal Engineer', 13 => 'Assistant Chief Engineer', 14 => 'Chief Engineer', 15 => 'Assistant Director (Engineering)', 16 => 'Deputy Director (Engineering)', 17 => 'Director (Engineering Services)']],
        ['MED', 'Medical & Health', [8 => 'Nursing Officer II', 9 => 'Nursing Officer I', 10 => 'Medical Officer', 12 => 'Senior Medical Officer', 13 => 'Principal Medical Officer', 14 => 'Chief Medical Officer', 15 => 'Assistant Director (Clinical Services)', 16 => 'Deputy Director (Clinical Services)', 17 => 'Director (Hospital Services)']],
        ['LEG', 'Legal Officer', [8 => 'Legal Officer II', 9 => 'Legal Officer I', 10 => 'Senior Legal Officer', 12 => 'Principal Legal Officer', 13 => 'Assistant Chief Legal Officer', 14 => 'Chief Legal Officer', 15 => 'Assistant Director (Legal Services)', 16 => 'Deputy Director (Legal Services)', 17 => 'Director (Legal Services)']],
        ['STA', 'Statistician / Planning Officer', [8 => 'Statistician II', 9 => 'Statistician I', 10 => 'Senior Statistician', 12 => 'Principal Statistician', 13 => 'Assistant Chief Statistician', 14 => 'Chief Statistician', 15 => 'Assistant Director (PRS)', 16 => 'Deputy Director (PRS)', 17 => 'Director (Planning, Research & Statistics)']],
        ['PRO', 'Procurement Officer', [8 => 'Procurement Officer II', 9 => 'Procurement Officer I', 10 => 'Senior Procurement Officer', 12 => 'Principal Procurement Officer', 13 => 'Assistant Chief Procurement Officer', 14 => 'Chief Procurement Officer', 15 => 'Assistant Director (Procurement)', 16 => 'Deputy Director (Procurement)', 17 => 'Director (Procurement)']],
        ['INF', 'Information Officer', [8 => 'Information Officer II', 9 => 'Information Officer I', 10 => 'Senior Information Officer', 12 => 'Principal Information Officer', 13 => 'Assistant Chief Information Officer', 14 => 'Chief Information Officer', 15 => 'Assistant Director (Press)', 16 => 'Deputy Director (Press & Public Relations)']],
    ];

    public function run(): void
    {
        $now = now();
        $stamp = fn (array $rows) => array_map(fn ($r) => $r + ['created_at' => $now, 'updated_at' => $now], $rows);

        // Geography
        DB::table('geopolitical_zones')->insert($stamp(array_map(fn ($id, $z) => ['id' => $id, 'name' => $z[0], 'code' => $z[1]], array_keys(NigerianData::ZONES), NigerianData::ZONES)));
        $states = json_decode(file_get_contents(database_path('data/states.json')), true);
        DB::table('states')->insert($stamp(array_map(fn ($s) => [
            'id' => $s['id'], 'name' => $s['name'], 'geopolitical_zone_id' => $s['zone_id'], 'capital' => NigerianData::CAPITALS[$s['name']] ?? null,
        ], $states)));
        $lgas = json_decode(file_get_contents(database_path('data/lgas.json')), true);
        foreach (array_chunk($lgas, 200) as $chunk) {
            DB::table('lgas')->insert($stamp(array_map(fn ($l) => ['name' => $l['name'], 'state_id' => $l['state_id']], $chunk)));
        }

        // MDAs
        $ministries = json_decode(file_get_contents(database_path('data/ministries_raw.json')), true);
        $rows = [];
        foreach ($ministries as $i => $name) {
            [$acronym, $sector] = self::MINISTRY_META[$i];
            $name = $i === 0 ? 'Office of the Head of the Civil Service of the Federation' : str_replace(['Labour,Employment', '  '], ['Labour, Employment', ' '], $name);
            $rows[] = [
                'id' => $i + 1, 'name' => $name, 'acronym' => $acronym, 'sector' => $sector,
                'address' => $i === 0 ? 'Federal Secretariat Complex, Phase I, Shehu Shagari Way, Abuja' : 'Federal Secretariat Complex, Phase '.(($i % 3) + 1).', Shehu Shagari Way, Central Business District, Abuja',
                'website' => 'https://'.strtolower($acronym).'.gov.ng',
            ];
        }
        DB::table('ministries')->insert($stamp($rows));

        $agencies = json_decode(file_get_contents(database_path('data/agencies.json')), true);
        DB::table('agencies')->insert($stamp(array_map(function ($a) {
            preg_match('/\(([A-Z][A-Za-z&\-]{1,15})\)/', $a['name'], $m);

            return ['ministry_id' => $a['ministry_id'], 'name' => trim($a['name']), 'acronym' => $m[1] ?? null];
        }, $agencies)));

        // Departments & units
        foreach ($rows as $m) {
            $sets = array_map(fn ($d) => [$d[0], $d[1], $d[2], false], self::COMMON_DEPARTMENTS);
            foreach (self::TECHNICAL[$m['sector']] ?? [$m['sector'].' Policy & Regulation', $m['sector'].' Technical Services'] as $t) {
                $sets[] = [$t, null, ['Programmes', 'Projects Monitoring'], true];
            }
            foreach ($sets as [$name, $code, $units, $technical]) {
                $deptId = DB::table('departments')->insertGetId([
                    'ministry_id' => $m['id'], 'name' => $name, 'code' => $code, 'is_technical' => $technical, 'created_at' => $now, 'updated_at' => $now,
                ]);
                DB::table('units')->insert($stamp(array_map(fn ($u) => ['department_id' => $deptId, 'name' => $u], $units)));
            }
        }

        // Grade levels (Federal service has no GL 11). CONPSS-style demo salary bands.
        $grades = [];
        foreach (array_merge(range(1, 10), range(12, 17)) as $level) {
            $min = round(840000 * (1.17 ** ($level - 1)), -3);
            $grades[] = [
                'level' => $level, 'name' => 'GL '.str_pad((string) $level, 2, '0', STR_PAD_LEFT),
                'category' => $level <= 6 ? 'Junior' : ($level <= 14 ? 'Senior' : 'Management'),
                'min_salary' => $min, 'max_salary' => round($min * 1.35, -3),
            ];
        }
        DB::table('grade_levels')->insert($stamp($grades));

        foreach (self::CADRES as [$code, $name, $designations]) {
            $cadreId = DB::table('cadres')->insertGetId(['code' => $code, 'name' => $name, 'description' => "{$name} cadre of the Federal Civil Service", 'created_at' => $now, 'updated_at' => $now]);
            DB::table('designations')->insert($stamp(array_map(fn ($gl, $d) => ['cadre_id' => $cadreId, 'name' => $d, 'grade_level' => $gl], array_keys($designations), $designations)));
        }

        DB::table('leave_types')->insert($stamp([
            ['name' => 'Annual Leave', 'days_allowed' => 30, 'is_paid' => true, 'color' => '#008751', 'description' => '30 working days for officers on GL 07 and above; 21 days below GL 07.'],
            ['name' => 'Casual Leave', 'days_allowed' => 7, 'is_paid' => true, 'color' => '#2f80ed', 'description' => 'Short absence for urgent private affairs.'],
            ['name' => 'Sick Leave', 'days_allowed' => 30, 'is_paid' => true, 'color' => '#eb5757', 'description' => 'Supported by a medical certificate from a government hospital.'],
            ['name' => 'Maternity Leave', 'days_allowed' => 112, 'is_paid' => true, 'color' => '#bb6bd9', 'description' => '16 weeks with full pay.'],
            ['name' => 'Paternity Leave', 'days_allowed' => 14, 'is_paid' => true, 'color' => '#56ccf2', 'description' => '14 working days for male officers whose spouse has delivered.'],
            ['name' => 'Study Leave with Pay', 'days_allowed' => 365, 'is_paid' => true, 'color' => '#f2994a', 'description' => 'For approved courses relevant to the officer\'s schedule of duty.'],
            ['name' => 'Examination Leave', 'days_allowed' => 10, 'is_paid' => true, 'color' => '#c8a415', 'description' => 'For officers writing approved professional examinations.'],
            ['name' => 'Compassionate Leave', 'days_allowed' => 7, 'is_paid' => true, 'color' => '#6b7280', 'description' => 'Bereavement or other exceptional circumstances.'],
            ['name' => 'Leave of Absence (Without Pay)', 'days_allowed' => 90, 'is_paid' => false, 'color' => '#334155', 'description' => 'Granted at the discretion of the Permanent Secretary.'],
        ]));
    }
}
