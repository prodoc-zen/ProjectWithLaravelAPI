<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('study_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->enum('type', ['flashcards', 'quiz', 'reviewer']);
            $table->enum('source', ['manual', 'ai'])->default('manual');
            $table->unsignedTinyInteger('progress')->default(0);
            $table->text('reviewer_content')->nullable();
            $table->text('generation_prompt')->nullable();
            $table->timestamps();
        });

        Schema::create('flashcards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('study_material_id')->constrained('study_materials')->cascadeOnDelete();
            $table->unsignedInteger('position')->default(0);
            $table->text('front');
            $table->text('back');
            $table->timestamps();
        });

        Schema::create('quiz_questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('study_material_id')->constrained('study_materials')->cascadeOnDelete();
            $table->unsignedInteger('position')->default(0);
            $table->text('question');
            $table->json('options');
            $table->unsignedTinyInteger('correct_index')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quiz_questions');
        Schema::dropIfExists('flashcards');
        Schema::dropIfExists('study_materials');
    }
};