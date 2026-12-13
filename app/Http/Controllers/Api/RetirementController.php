<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Statutory retirement planner: 60 years of age or 35 years of service, whichever is earlier. */
class RetirementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $months = min(max((int) $request->query('months', 24), 1), 120);
        $from = now()->toDateString();
        $to = now()->addMonths($months)->toDateString();

        $rows = Employee::query()
            ->with(['ministry:id,name,acronym', 'designation:id,name', 'gradeLevel:id,level,name', 'state:id,name'])
            ->whereIn('employment_status', ['Active', 'On Leave', 'Seconded'])
            ->when($request->filled('ministry_id'), fn ($q) => $q->where('ministry_id', $request->query('ministry_id')))
            ->get()
            ->filter(fn (Employee $e) => $e->retirement_date >= $from && $e->retirement_date <= $to)
            ->map(function (Employee $e) {
                $byAge = $e->date_of_birth->copy()->addYears(Employee::RETIREMENT_AGE)->toDateString();
                $e->setAttribute('retirement_basis', $byAge === $e->retirement_date ? 'Age (60 years)' : 'Service (35 years)');
                $e->setAttribute('days_left', (int) now()->diffInDays($e->retirement_date));

                return $e;
            })
            ->sortBy('retirement_date')
            ->values();

        $byQuarter = $rows->groupBy(fn ($e) => 'Q'.ceil(substr($e->retirement_date, 5, 2) / 3).' '.substr($e->retirement_date, 0, 4))
            ->map(fn ($g, $k) => ['label' => $k, 'value' => $g->count()])->values();

        return response()->json([
            'data' => $rows,
            'summary' => [
                'total' => $rows->count(),
                'next_90_days' => $rows->where('days_left', '<=', 90)->count(),
                'by_age' => $rows->where('retirement_basis', 'Age (60 years)')->count(),
                'by_service' => $rows->where('retirement_basis', 'Service (35 years)')->count(),
                'directors' => $rows->filter(fn ($e) => $e->gradeLevel?->level >= 15)->count(),
            ],
            'by_quarter' => $byQuarter,
        ]);
    }
}
