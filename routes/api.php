<?php

use App\Http\Controllers\Api;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| OHCSF Deployment & Redeployment Management System API  (prefix: /api)
|--------------------------------------------------------------------------
| Token auth via Laravel Sanctum: send "Authorization: Bearer <token>".
*/

Route::post('auth/login', [Api\AuthController::class, 'login'])->middleware('throttle:10,1');

// Public QR verification (ID cards, deployment letters, request slips).
Route::middleware('throttle:60,1')->prefix('public')->group(function () {
    Route::get('verify/{token}', [Api\PublicController::class, 'verify']);
    Route::get('track', [Api\PublicController::class, 'track']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('auth/me', [Api\AuthController::class, 'me']);
    Route::post('auth/logout', [Api\AuthController::class, 'logout']);
    Route::post('auth/change-password', [Api\AuthController::class, 'changePassword']);

    Route::get('dashboard', [Api\DashboardController::class, 'index']);

    Route::prefix('lookups')->group(function () {
        Route::get('/', [Api\LookupController::class, 'index']);
        Route::get('lgas', [Api\LookupController::class, 'lgas']);
        Route::get('departments', [Api\LookupController::class, 'departments']);
        Route::get('units', [Api\LookupController::class, 'units']);
        Route::get('employees', [Api\LookupController::class, 'employees']);
    });

    Route::get('settings', [Api\SettingController::class, 'index']);
    Route::put('settings', [Api\SettingController::class, 'update']);

    // Enrollment & biometrics
    Route::get('employees/export', [Api\EmployeeController::class, 'export']);
    Route::post('employees/{id}/photo', [Api\EmployeeController::class, 'uploadPhoto']);
    Route::get('enrollment/stats', [Api\EnrollmentController::class, 'stats']);
    Route::post('employees/{id}/verify-enrollment', [Api\EnrollmentController::class, 'verify']);
    Route::post('employees/{id}/biometrics', [Api\EnrollmentController::class, 'captureBiometrics']);
    Route::post('employees/{id}/biometrics/verify', [Api\EnrollmentController::class, 'verifyBiometrics']);
    Route::delete('employees/{id}/biometrics', [Api\EnrollmentController::class, 'deleteBiometrics']);
    Route::apiResource('employees', Api\EmployeeController::class);

    // Deployment, re-deployment, requests, reporting log, tracker
    Route::get('deployments/stats', [Api\DeploymentController::class, 'stats']);
    Route::apiResource('deployments', Api\DeploymentController::class);
    Route::apiResource('redeployment-requests', Api\RedeploymentRequestController::class);
    Route::get('reporting-logs/stats', [Api\ReportingLogController::class, 'stats']);
    Route::post('reporting-logs/resolve', [Api\ReportingLogController::class, 'resolve']);
    Route::get('reporting-logs', [Api\ReportingLogController::class, 'index']);
    Route::post('reporting-logs', [Api\ReportingLogController::class, 'store']);
    Route::get('tracker', [Api\TrackerController::class, 'index']);
    Route::get('tracker/lookup', [Api\TrackerController::class, 'lookup']);

    Route::middleware('role:super_admin,hocsf,permanent_secretary,director,hr_officer')->group(function () {
        Route::get('reports/summary', [Api\ReportController::class, 'summary']);
        Route::get('reports/export', [Api\ReportController::class, 'export']);
    });

    // Workflows (approve / reject restricted to Directors and above)
    foreach (['deployments' => Api\DeploymentController::class, 'redeployment-requests' => Api\RedeploymentRequestController::class, 'leave-requests' => Api\LeaveRequestController::class, 'promotions' => Api\PromotionController::class] as $uri => $ctrl) {
        Route::post("{$uri}/{id}/approve", [$ctrl, 'approve']);
        Route::post("{$uri}/{id}/reject", [$ctrl, 'reject']);
    }
    Route::get('promotions/eligible', [Api\PromotionController::class, 'eligible']);
    Route::apiResource('leave-requests', Api\LeaveRequestController::class);
    Route::apiResource('promotions', Api\PromotionController::class);
    Route::apiResource('appraisals', Api\AppraisalController::class);

    // Learning & development
    Route::post('trainings/{id}/participants', [Api\TrainingController::class, 'enroll']);
    Route::patch('training-participants/{id}', [Api\TrainingController::class, 'updateParticipant']);
    Route::delete('training-participants/{id}', [Api\TrainingController::class, 'removeParticipant']);
    Route::apiResource('trainings', Api\TrainingController::class);

    Route::get('retirements', [Api\RetirementController::class, 'index']);
    Route::apiResource('circulars', Api\CircularController::class);

    // Organisation & master data
    Route::apiResource('ministries', Api\MinistryController::class);
    Route::apiResource('agencies', Api\AgencyController::class);
    Route::apiResource('departments', Api\DepartmentController::class);
    Route::apiResource('units', Api\UnitController::class);
    Route::apiResource('cadres', Api\CadreController::class);
    Route::apiResource('grade-levels', Api\GradeLevelController::class);
    Route::apiResource('designations', Api\DesignationController::class);
    Route::apiResource('leave-types', Api\LeaveTypeController::class);

    // Administration
    Route::middleware('role:super_admin')->group(function () {
        Route::apiResource('users', Api\UserController::class);
        Route::get('activity-logs', [Api\ActivityLogController::class, 'index']);
    });
});
