<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Digital Employee Deployment & Redeployment Management System:
 * enrollment, biometrics, deployments, re-deployment requests,
 * QR-verified reporting log and system settings.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->uuid('qr_token')->nullable()->unique();
            $table->string('enrollment_status', 20)->default('Pending')->index(); // Pending | Enrolled | Verified
            $table->timestamp('enrolled_at')->nullable();
            $table->foreignId('enrolled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
        });

        Schema::create('redeployment_requests', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no')->unique();
            $table->uuid('qr_token')->unique();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('current_ministry_id')->nullable()->constrained('ministries')->nullOnDelete();
            $table->foreignId('preferred_ministry_id')->nullable()->constrained('ministries')->nullOnDelete();
            $table->foreignId('preferred_state_id')->nullable()->constrained('states')->nullOnDelete();
            $table->string('reason_category', 40);
            $table->text('reason');
            $table->string('status', 20)->default('Pending')->index(); // Pending | Approved | Rejected
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('deployments', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no')->unique();
            $table->uuid('qr_token')->unique();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20)->index(); // Deployment | Re-Deployment
            $table->string('category', 30)->default('General'); // General | Special | Compassionate | Disciplinary | Secondment
            $table->foreignId('from_ministry_id')->nullable()->constrained('ministries')->nullOnDelete();
            $table->foreignId('from_department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('to_ministry_id')->constrained('ministries');
            $table->foreignId('to_department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->foreignId('to_unit_id')->nullable()->constrained('units')->nullOnDelete();
            $table->foreignId('to_state_id')->nullable()->constrained('states')->nullOnDelete();
            $table->string('duty_station')->nullable();
            $table->text('reason')->nullable();
            $table->date('effective_date');
            $table->date('reporting_deadline')->nullable();
            $table->string('status', 20)->default('Pending')->index(); // Pending | Approved | Rejected | Reported
            $table->foreignId('request_id')->nullable()->constrained('redeployment_requests')->nullOnDelete();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamp('letter_issued_at')->nullable();
            $table->timestamp('reported_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::table('redeployment_requests', function (Blueprint $table) {
            $table->foreignId('deployment_id')->nullable()->constrained()->nullOnDelete();
        });

        // Tracking timeline shared by deployments and re-deployment requests.
        Schema::create('workflow_events', function (Blueprint $table) {
            $table->id();
            $table->morphs('trackable');
            $table->string('stage', 30); // submitted | reviewed | approved | rejected | letter_issued | reported
            $table->string('title');
            $table->text('note')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('reporting_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('deployment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('ministry_id')->constrained();
            $table->timestamp('reported_at');
            $table->string('method', 20); // QR Scan | Biometric | Manual
            $table->boolean('on_time')->default(true);
            $table->string('location')->nullable();
            $table->text('remarks')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('biometrics', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('face_image')->nullable();
            $table->json('fingers'); // [{finger: 'R1', quality: 91}]
            $table->string('template_hash', 64);
            $table->string('device', 60)->nullable();
            $table->unsignedTinyInteger('quality')->default(0);
            $table->unsignedInteger('verifications')->default(0);
            $table->timestamp('last_verified_at')->nullable();
            $table->foreignId('captured_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('captured_at');
            $table->timestamps();
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::table('redeployment_requests', fn (Blueprint $t) => $t->dropConstrainedForeignId('deployment_id'));
        foreach (['settings', 'biometrics', 'reporting_logs', 'workflow_events', 'deployments', 'redeployment_requests'] as $t) {
            Schema::dropIfExists($t);
        }
        Schema::table('employees', function (Blueprint $table) {
            $table->dropConstrainedForeignId('enrolled_by');
            $table->dropUnique(['qr_token']);
            $table->dropColumn(['qr_token', 'enrollment_status', 'enrolled_at', 'verified_at']);
        });
    }
};
