<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Local public-form rows stay the backup. reonix_synced_at is set only after
 * the portal copy succeeds. Career and appraisal rows exist so a remote
 * failure still returns the local id.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contact_messages', function (Blueprint $table) {
            $table->timestamp('reonix_synced_at')->nullable();
        });
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->timestamp('reonix_synced_at')->nullable();
        });
        Schema::table('training_applications', function (Blueprint $table) {
            $table->timestamp('reonix_synced_at')->nullable();
        });

        Schema::create('career_applications', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('email');
            $table->string('mobile');
            $table->string('application_type');
            $table->date('birth_date')->nullable();
            $table->string('gender', 20)->nullable();
            $table->text('message')->nullable();
            $table->string('cv_path')->nullable();
            $table->string('cv_original_name')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('reonix_synced_at')->nullable();
            $table->timestamps();
        });

        Schema::create('appraisal_requests', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('phone');
            $table->string('email')->nullable();
            $table->string('ada', 50);
            $table->string('pafta', 50);
            $table->string('parsel', 50);
            $table->string('address', 500);
            $table->timestamp('requested_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('reonix_synced_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appraisal_requests');
        Schema::dropIfExists('career_applications');

        Schema::table('training_applications', function (Blueprint $table) {
            $table->dropColumn('reonix_synced_at');
        });
        Schema::table('newsletter_subscribers', function (Blueprint $table) {
            $table->dropColumn('reonix_synced_at');
        });
        Schema::table('contact_messages', function (Blueprint $table) {
            $table->dropColumn('reonix_synced_at');
        });
    }
};
