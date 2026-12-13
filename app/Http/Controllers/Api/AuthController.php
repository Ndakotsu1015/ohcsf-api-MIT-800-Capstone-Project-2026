<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $credentials['email'])->first();
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => ['The email or password is incorrect.']]);
        }
        if (! $user->is_active) {
            throw ValidationException::withMessages(['email' => ['Your account is disabled. Please contact the ICT Department.']]);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        ActivityLog::create([
            'user_id' => $user->id, 'action' => 'login', 'subject_type' => 'User', 'subject_id' => $user->id,
            'description' => "{$user->name} signed in", 'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'token' => $user->createToken('spa')->plainTextToken,
            'user' => $this->profile($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->profile($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => 'required|current_password',
            'password' => 'required|string|min:8|confirmed',
        ]);
        $request->user()->update(['password' => $data['password']]);

        return response()->json(['message' => 'Password changed successfully.']);
    }

    private function profile(User $user): array
    {
        $user->loadMissing(['employee.designation:id,name', 'employee.gradeLevel:id,level,name', 'ministry:id,name,acronym']);

        return array_merge($user->toArray(), ['can_approve' => $user->canApprove()]);
    }
}
