<?php

namespace App\Http\Controllers\Api\Concerns;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Adds approve / reject endpoints to a workflow controller.
 * The model needs: status, approved_by, decided_at, remarks.
 */
trait HandlesApproval
{
    public function approve(Request $request, int $id): JsonResponse
    {
        return $this->decide($request, $id, $this->approvedStatus());
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        return $this->decide($request, $id, $this->rejectedStatus());
    }

    protected function approvedStatus(): string { return 'Approved'; }

    protected function rejectedStatus(): string { return 'Rejected'; }

    /** Side effects once a request is approved (e.g. update the staff record). */
    protected function onApproved(Model $record): void {}

    /** Runs after any decision (approve or reject), inside the transaction. */
    protected function onDecided(Model $record, string $status, ?string $remarks): void {}

    protected function decide(Request $request, int $id, string $status): JsonResponse
    {
        if (! $request->user()->canApprove()) {
            return response()->json(['message' => 'Only Directors, Permanent Secretaries and the Head of Service can approve requests.'], 403);
        }
        $data = $request->validate(['remarks' => 'nullable|string|max:1000']);
        $record = $this->model::findOrFail($id);

        if ($record->status !== 'Pending') {
            return response()->json(['message' => "This request has already been {$record->status}."], 422);
        }

        DB::transaction(function () use ($record, $status, $data, $request) {
            $record->update([
                'status' => $status,
                'approved_by' => $request->user()->id,
                'decided_at' => now(),
                'remarks' => $data['remarks'] ?? $record->remarks,
            ]);
            if ($status === $this->approvedStatus()) {
                $this->onApproved($record);
            }
            $this->onDecided($record, $status, $data['remarks'] ?? null);
        });

        return response()->json(['data' => $record->fresh($this->with), 'message' => "Request {$status}."]);
    }
}
