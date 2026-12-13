<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = ActivityLog::with('user:id,name,role')->latest();
        foreach (['action', 'subject_type', 'user_id'] as $f) {
            if ($request->filled($f)) {
                $q->where($f, $request->query($f));
            }
        }
        if ($term = $request->query('search')) {
            $q->where('description', 'like', "%{$term}%");
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 20), 100)));
    }
}
