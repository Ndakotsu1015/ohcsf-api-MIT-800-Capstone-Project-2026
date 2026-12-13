<?php

namespace App\Http\Controllers\Api;

use App\Models\Training;
use App\Models\TrainingParticipant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrainingController extends CrudController
{
    protected string $model = Training::class;

    protected array $withCount = ['participants'];

    protected array $showWith = [
        'participants.employee:id,title,first_name,middle_name,last_name,file_no,gender,ministry_id,grade_level_id,photo,date_of_birth,date_of_first_appointment',
        'participants.employee.ministry:id,acronym', 'participants.employee.gradeLevel:id,name',
    ];

    protected array $searchable = ['title', 'provider', 'venue', 'category'];

    protected array $filterable = ['status', 'category', 'mode', 'provider'];

    protected array $sortable = ['id', 'title', 'start_date', 'created_at'];

    protected string $defaultSort = '-start_date';

    protected function rules(Request $request, ?Model $record = null): array
    {
        return [
            'title' => 'required|string|max:255',
            'provider' => 'required|string|max:255',
            'category' => 'required|string|max:40',
            'venue' => 'required|string|max:255',
            'mode' => 'required|in:Physical,Virtual,Hybrid',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'capacity' => 'required|integer|min:1|max:1000',
            'cost_per_head' => 'nullable|numeric|min:0',
            'description' => 'nullable|string',
            'status' => 'required|in:Planned,Ongoing,Completed,Cancelled',
        ];
    }

    public function enroll(Request $request, int $id): JsonResponse
    {
        $this->authorizeWrite($request);
        $training = Training::withCount('participants')->findOrFail($id);
        $data = $request->validate(['employee_ids' => 'required|array|min:1', 'employee_ids.*' => 'exists:employees,id']);

        $existing = $training->participants()->pluck('employee_id')->all();
        $new = array_values(array_diff($data['employee_ids'], $existing));
        if ($training->participants_count + count($new) > $training->capacity) {
            return response()->json(['message' => "Only {$this->seatsLeft($training)} seat(s) left on this programme."], 422);
        }
        foreach ($new as $employeeId) {
            $training->participants()->create(['employee_id' => $employeeId, 'status' => 'Nominated']);
        }

        return response()->json(['message' => count($new).' officer(s) nominated.', 'data' => $training->fresh($this->showWith)]);
    }

    public function updateParticipant(Request $request, int $participantId): JsonResponse
    {
        $this->authorizeWrite($request);
        $p = TrainingParticipant::findOrFail($participantId);
        $data = $request->validate([
            'status' => 'required|in:Nominated,Attending,Completed,Absent',
            'score' => 'nullable|integer|min:0|max:100',
        ]);
        if ($data['status'] === 'Completed' && ! $p->certificate_no) {
            $data['certificate_no'] = sprintf('OHCSF/TRN/%d/%05d', now()->year, $p->id);
        }
        $p->update($data);

        return response()->json(['data' => $p->fresh(['employee']), 'message' => 'Participant updated.']);
    }

    public function removeParticipant(Request $request, int $participantId): JsonResponse
    {
        $this->authorizeWrite($request);
        TrainingParticipant::findOrFail($participantId)->delete();

        return response()->json(['message' => 'Participant removed.']);
    }

    private function seatsLeft(Training $t): int
    {
        return max(0, $t->capacity - $t->participants_count);
    }
}
