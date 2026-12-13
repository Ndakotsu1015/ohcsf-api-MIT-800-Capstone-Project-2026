<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Setting::values()]);
    }

    public function update(Request $request): JsonResponse
    {
        if (! $request->user()->hasRole('super_admin')) {
            return response()->json(['message' => 'Only the System Administrator can change system settings.'], 403);
        }
        $data = $request->validate([
            'org_name' => 'sometimes|required|string|max:200',
            'system_name' => 'sometimes|required|string|max:200',
            'signatory_name' => 'sometimes|required|string|max:120',
            'signatory_title' => 'sometimes|required|string|max:160',
            'office_address' => 'sometimes|required|string|max:255',
            'reporting_window_days' => 'sometimes|required|integer|min:1|max:90',
            'require_biometric_for_reporting' => 'sometimes|boolean',
            'allow_staff_requests' => 'sometimes|boolean',
        ]);
        Setting::write(array_map(fn ($v) => is_bool($v) ? ($v ? '1' : '0') : (string) $v, $data));
        \App\Models\ActivityLog::create([
            'user_id' => $request->user()->id, 'action' => 'updated', 'subject_type' => 'Setting', 'subject_id' => 0,
            'description' => 'Updated system settings ('.implode(', ', array_keys($data)).')', 'ip_address' => $request->ip(),
        ]);

        return response()->json(['data' => Setting::values(), 'message' => 'Settings saved.']);
    }
}
