<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedInteger('prompt_tokens')->default(25)->after('avatar');
            $table->unsignedInteger('upload_tokens')->default(10)->after('prompt_tokens');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['prompt_tokens', 'upload_tokens']);
        });
    }
};