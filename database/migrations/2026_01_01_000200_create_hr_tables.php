<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->string('file_no')->unique();
            $table->string('ippis_no')->unique();
            $table->string('title', 20);
            $table->string('first_name');
            $table->string('middle_name')->nullable();
            $table->string('last_name');
            $table->enum('gender', ['Male', 'Female']);
            $table->date('date_of_birth');
            $table->enum('marital_status', ['Single', 'Married', 'Divorced', 'Widowed']);
            $table->string('religion', 30)->nullable();
            $table->string('phone', 20);
            $table->string('email')->unique();
            $table->string('nin', 11)->unique();
            $table->string('bvn', 11)->nullable();
            $table->text('residential_address')->nullable();
            $table->text('permanent_address')->nullable();
            $table->foreignId('state_id')->constrained();
            $table->foreignId('lga_id')->constrained();
            $table->foreignId('ministry_id')->constrained();
            $table->foreignId('department_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('unit_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('cadre_id')->constrained();
            $table->foreignId('designation_id')->constrained();
            $table->foreignId('grade_level_id')->constrained();
            $table->unsignedTinyInteger('step')->default(1);
            $table->date('date_of_first_appointment');
            $table->date('date_of_present_appointment')->nullable();
            $table->date('date_of_confirmation')->nullable();
            $table->string('highest_qualification')->nullable();
            $table->json('qualifications')->nullable();
            $table->string('employment_status', 20)->default('Active')->index();
            $table->string('photo')->nullable();
            $table->string('bank_name')->nullable();
            $table->string('next_of_kin_name')->nullable();
            $table->string('next_of_kin_relationship')->nullable();
            $table->string('next_of_kin_phone')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedSmallInteger('days');
            $table->text('reason')->nullable();
            $table->foreignId('relief_officer_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->string('status', 20)->default('Pending')->index();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('trainings', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('provider');
            $table->string('category', 40);
            $table->string('venue');
            $table->string('mode', 20)->default('Physical'); // Physical | Virtual | Hybrid
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedSmallInteger('capacity')->default(30);
            $table->decimal('cost_per_head', 12, 2)->default(0);
            $table->text('description')->nullable();
            $table->string('status', 20)->default('Planned');
            $table->timestamps();
        });

        Schema::create('training_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('training_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('Nominated'); // Nominated | Attending | Completed | Absent
            $table->unsignedTinyInteger('score')->nullable();
            $table->string('certificate_no')->nullable();
            $table->timestamps();
            $table->unique(['training_id', 'employee_id']);
        });

        Schema::create('promotions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->foreignId('from_grade_level_id')->constrained('grade_levels');
            $table->foreignId('to_grade_level_id')->constrained('grade_levels');
            $table->foreignId('to_designation_id')->nullable()->constrained('designations')->nullOnDelete();
            $table->unsignedTinyInteger('exam_score')->nullable();
            $table->unsignedTinyInteger('aper_score')->nullable();
            $table->string('status', 20)->default('Pending')->index(); // Pending | Approved | Deferred | Rejected
            $table->date('effective_date')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('appraisals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('appraiser_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('job_knowledge');
            $table->unsignedTinyInteger('quality_of_work');
            $table->unsignedTinyInteger('punctuality');
            $table->unsignedTinyInteger('initiative');
            $table->unsignedTinyInteger('communication');
            $table->unsignedTinyInteger('leadership');
            $table->unsignedTinyInteger('total_score'); // percentage
            $table->string('rating', 20);
            $table->text('comments')->nullable();
            $table->string('status', 20)->default('Submitted'); // Draft | Submitted | Countersigned
            $table->timestamps();
            $table->unique(['employee_id', 'year']);
        });

        Schema::create('circulars', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no')->unique();
            $table->string('title');
            $table->text('body');
            $table->string('category', 30)->default('Circular'); // Circular | Memo | Announcement | Event
            $table->string('priority', 20)->default('Normal'); // Normal | Important | Urgent
            $table->timestamp('published_at')->nullable();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 30);
            $table->string('subject_type')->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('description');
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        foreach (['activity_logs', 'circulars', 'appraisals', 'promotions', 'training_participants', 'trainings', 'leave_requests', 'employees'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
