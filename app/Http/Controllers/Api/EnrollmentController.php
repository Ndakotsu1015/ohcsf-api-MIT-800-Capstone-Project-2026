<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Biometric;
use App\Models\Employee;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Officer enrollment and biometric capture.
 *
 * Fingerprint data arrives from the capture client as per-finger quality
 * scores plus a template. In this build the capture client simulates the
 * scanner; plug a vendor SDK (e.g. SecuGen / DigitalPersona) into the
 * frontend BiometricDevice service to send real templates.
 */
class EnrollmentController extends Controller
{
    private const WRITERS = ['super_admin', 'hr_officer'];

    public function stats(): JsonResponse
    {
        $total = Employee::count();
        $captured = Biometric::count();
        $byStatus = Employee::selectRaw('enrollment_status, count(*) as n')->groupBy('enrollment_status')->pluck('n', 'enrollment_status');

        return response()->json([
            'total' => $total,
            'pending' => (int) ($byStatus['Pending'] ?? 0),
            'enrolled' => (int) ($byStatus['Enrolled'] ?? 0),
            'verified' => (int) ($byStatus['Verified'] ?? 0),
            'biometrics' => $captured,
            'coverage_pct' => $total ? round($captured / $total * 100, 1) : 0,
            'avg_quality' => (int) round((float) Biometric::avg('quality')),
            'this_month' => Employee::where('enrolled_at', '>=', now()->startOfMonth())->count(),
            'verifications_today' => Biometric::whereDate('last_verified_at', now())->count(),
        ]);
    }

    /** Director-level sign-off that the officer's enrollment record is genuine. */
    public function verify(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canApprove()) {
            return response()->json(['message' => 'Only Directors and above can verify enrollment.'], 403);
        }
        $employee = Employee::with('biometric')->findOrFail($id);
        if (! $employee->biometric) {
            return response()->json(['message' => 'Capture the officer\'s biometrics before verifying enrollment.'], 422);
        }
        $employee->update(['enrollment_status' => 'Verified', 'verified_at' => now()]);

        return response()->json(['data' => $employee->only('id', 'enrollment_status', 'verified_at'), 'message' => 'Enrollment verified.']);
    }

    public function captureBiometrics(Request $request, int $id): JsonResponse
    {
        $this->authorize_($request);
        $employee = Employee::findOrFail($id);
        $data = $request->validate([
            'fingers' => 'required|array|min:2|max:10',
            'fingers.*.finger' => ['required', Rule::in(array_keys(Biometric::FINGERS))],
            'fingers.*.quality' => 'required|integer|min:0|max:100',
            'template' => 'required|string|max:20000',
            'face_image' => ['nullable', 'string', 'max:3000000', 'regex:/^data:image\/(jpeg|png|webp);base64,/'],
            'device' => 'nullable|string|max:60',
        ]);
        if (count(array_unique(array_column($data['fingers'], 'finger'))) !== count($data['fingers'])) {
            return response()->json(['message' => 'Each finger can only be captured once.', 'errors' => ['fingers' => ['Duplicate finger.']]], 422);
        }

        $face = $employee->biometric?->face_image;
        if (! empty($data['face_image'])) {
            [$meta, $b64] = explode(',', $data['face_image'], 2);
            $bytes = base64_decode($b64, true);
            if ($bytes === false || @getimagesizefromstring($bytes) === false) {
                return response()->json(['message' => 'The face image is not a valid picture.'], 422);
            }
            $ext = str_contains($meta, 'png') ? 'png' : (str_contains($meta, 'webp') ? 'webp' : 'jpg');
            $path = "biometrics/face-{$employee->id}-".now()->timestamp.".{$ext}";
            Storage::disk('public')->put($path, $bytes);
            $face = 'storage/'.$path;
        }

        $bio = Biometric::updateOrCreate(['employee_id' => $employee->id], [
            'fingers' => array_values($data['fingers']),
            'template_hash' => hash('sha256', $data['template'].$employee->qr_token),
            'quality' => (int) round(collect($data['fingers'])->avg('quality')),
            'face_image' => $face,
            'device' => $data['device'] ?? 'OHCSF Capture Client',
            'captured_by' => $request->user()->id,
            'captured_at' => now(),
        ]);
        if ($employee->enrollment_status === 'Pending') {
            $employee->update(['enrollment_status' => 'Enrolled', 'enrolled_at' => $employee->enrolled_at ?? now()]);
        }

        return response()->json(['data' => $bio->fresh(), 'message' => 'Biometrics captured successfully.'], 201);
    }

    /**
     * 1:1 fingerprint verification against the enrolled template. The capture
     * client sends the finger it scanned and the match score from the SDK.
     */
    public function verifyBiometrics(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'finger' => ['required', Rule::in(array_keys(Biometric::FINGERS))],
            'score' => 'required|integer|min:0|max:100',
        ]);
        $bio = Biometric::where('employee_id', $id)->first();
        if (! $bio) {
            return response()->json(['matched' => false, 'message' => 'No biometrics on record for this officer.'], 404);
        }
        $enrolled = collect($bio->fingers)->pluck('finger')->contains($data['finger']);
        $matched = $enrolled && $data['score'] >= 60;
        if ($matched) {
            $bio->update(['verifications' => $bio->verifications + 1, 'last_verified_at' => now()]);
        }

        return response()->json([
            'matched' => $matched,
            'score' => $data['score'],
            'message' => $matched ? 'Fingerprint matched.' : ($enrolled ? 'Fingerprint did not match.' : 'That finger was not enrolled.'),
        ]);
    }

    public function deleteBiometrics(Request $request, int $id): JsonResponse
    {
        $this->authorize_($request);
        $bio = Biometric::where('employee_id', $id)->firstOrFail();
        if ($bio->face_image) {
            Storage::disk('public')->delete(str_replace('storage/', '', $bio->face_image));
        }
        $bio->delete();
        Employee::whereKey($id)->update(['enrollment_status' => 'Pending', 'verified_at' => null]);

        return response()->json(['message' => 'Biometric record removed.']);
    }

    private function authorize_(Request $request): void
    {
        if (! $request->user()->hasRole(...self::WRITERS)) {
            abort(response()->json(['message' => 'Only DAR enrollment officers can capture biometrics.'], 403));
        }
    }
}
