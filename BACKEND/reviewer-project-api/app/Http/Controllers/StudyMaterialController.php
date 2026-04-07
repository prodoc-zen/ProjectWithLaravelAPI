<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\StudyMaterial;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use PhpOffice\PhpWord\IOFactory;
use Smalot\PdfParser\Parser as PdfParser;

class StudyMaterialController extends Controller
{
    private const TEXT_PROMPT_TOKEN_COST = 1;
    private const FILE_UPLOAD_TOKEN_COST = 1;

    public function index(Request $request): JsonResponse
    {
        $materials = $request->user()
            ->studyMaterials()
            ->with(['flashcards', 'quizQuestions'])
            ->latest()
            ->get()
            ->map(fn (StudyMaterial $material) => $this->formatMaterial($material, $request->user()->id));

        return response()->json($materials);
    }

    public function show(Request $request, StudyMaterial $studyMaterial): JsonResponse
    {
        $material = $this->ownedMaterial($request, $studyMaterial->load(['flashcards', 'quizQuestions']));
        $this->touchRecent($request->user()->id, $material->id);

        return response()->json($this->formatMaterial($material, $request->user()->id));
    }

    public function recent(Request $request): JsonResponse
    {
        $recentMaterials = StudyMaterial::query()
            ->join('recent_material_views', 'recent_material_views.study_material_id', '=', 'study_materials.id')
            ->where('recent_material_views.user_id', $request->user()->id)
            ->where(function ($query) use ($request) {
                $query->where('study_materials.user_id', $request->user()->id)
                    ->orWhere('study_materials.is_public', true);
            })
            ->orderByDesc('recent_material_views.last_viewed_at')
            ->select('study_materials.*')
            ->with(['flashcards', 'quizQuestions'])
            ->limit(8)
            ->get()
            ->map(fn (StudyMaterial $material) => $this->formatMaterial($material, $request->user()->id));

        return response()->json($recentMaterials);
    }

    public function store(Request $request): JsonResponse
    {
        $payload = $this->validateMaterial($request);

        $material = DB::transaction(function () use ($request, $payload) {
            $material = $request->user()->studyMaterials()->create([
                'title' => $payload['title'],
                'type' => $payload['type'],
                'source' => 'manual',
                'progress' => $payload['progress'] ?? 0,
                'reviewer_content' => $payload['type'] === 'reviewer' ? ($payload['reviewer_content'] ?? '') : null,
            ]);

            $this->syncMaterialItems($material, $payload);

            return $material->load(['flashcards', 'quizQuestions']);
        });

        return response()->json($this->formatMaterial($material, $request->user()->id), 201);
    }

    public function update(Request $request, StudyMaterial $studyMaterial): JsonResponse
    {
        $material = $this->ownedMaterial($request, $studyMaterial);
        $payload = $this->validateMaterial($request);

        DB::transaction(function () use ($material, $payload) {
            $material->update([
                'title' => $payload['title'],
                'type' => $payload['type'],
                'progress' => $payload['progress'] ?? $material->progress,
                'reviewer_content' => $payload['type'] === 'reviewer' ? ($payload['reviewer_content'] ?? '') : null,
            ]);

            $this->syncMaterialItems($material, $payload);
        });

        return response()->json($this->formatMaterial($material->fresh(['flashcards', 'quizQuestions']), $request->user()->id));
    }

    public function destroy(Request $request, StudyMaterial $studyMaterial): JsonResponse
    {
        $material = $this->ownedMaterial($request, $studyMaterial);
        $material->delete();

        return response()->json(['message' => 'Material deleted.']);
    }

    public function share(Request $request, StudyMaterial $studyMaterial): JsonResponse
    {
        $material = $this->ownedMaterial($request, $studyMaterial);
        $payload = $request->validate([
            'is_public' => ['required', 'boolean'],
        ]);

        $isPublic = (bool) $payload['is_public'];

        if ($isPublic && !$material->share_token) {
            $material->share_token = Str::random(40);
        }

        $material->is_public = $isPublic;
        $material->save();

        $shareUrl = null;
        if ($material->is_public && $material->share_token) {
            $frontendBase = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');
            $shareUrl = $frontendBase . '/shared/' . $material->share_token;
        }

        return response()->json([
            'share_token' => $material->share_token,
            'share_url' => $shareUrl,
            'is_public' => (bool) $material->is_public,
            'message' => $material->is_public ? 'Material is now public.' : 'Material is now private.',
        ]);
    }

    public function updateProgress(Request $request, StudyMaterial $studyMaterial): JsonResponse
    {
        $material = $this->ownedMaterial($request, $studyMaterial);
        $payload = $request->validate([
            'progress' => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        $material->update([
            'progress' => $payload['progress'],
        ]);

        return response()->json($this->formatMaterial($material->fresh(['flashcards', 'quizQuestions']), $request->user()->id));
    }

    public function sharedView(Request $request, string $shareToken): JsonResponse
    {
        $material = StudyMaterial::query()
            ->where('share_token', $shareToken)
            ->where('is_public', true)
            ->with(['flashcards', 'quizQuestions'])
            ->firstOrFail();

        $user = Auth::guard('sanctum')->user() ?? $request->user();
        if ($user) {
            $this->touchRecent($user->id, $material->id);
        }

        $formatted = $this->formatMaterial($material, $user?->id);

        return response()->json($formatted);
    }

    public function generate(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'title' => ['nullable', 'string', 'max:1000'],
            'type' => ['required', 'in:flashcards,quiz,reviewer'],
            'prompt' => ['nullable', 'string', 'max:1000'],
            'difficulty' => ['nullable', 'in:easy,medium,hard'],
            'item_count' => ['nullable', 'integer', 'min:3', 'max:30'],
            'tone' => ['nullable', 'string', 'max:1000'],
            'source_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:15360'],
        ]);

        $sourceFile = $request->file('source_file');
        $userPrompt = $this->buildUserPrompt($payload, $sourceFile);

        if (blank($userPrompt) && !$sourceFile) {
            return response()->json(['error' => 'Please provide notes/prompt or upload a file.'], 422);
        }

        $apiKey = config('services.openrouter.api_key');
        if (empty($apiKey)) {
            return response()->json(['error' => 'OpenRouter API key not configured.'], 500);
        }

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $apiKey,
            'Content-Type' => 'application/json',
        ])->timeout(180)->post('https://openrouter.ai/api/v1/chat/completions', [
            'model' => 'openai/gpt-4o-mini',
            'temperature' => 0.4,
            'messages' => $this->buildGenerationMessages($payload, $userPrompt, $sourceFile),
        ]);

        if ($response->failed()) {
            return response()->json([
                'error' => 'Failed to reach AI service.',
                'details' => $response->json(),
            ], 502);
        }

        $content = trim((string) $response->json('choices.0.message.content', ''));
        $content = preg_replace('/^```json\s*/i', '', $content);
        $content = preg_replace('/\s*```$/', '', $content);
        $parsed = json_decode($content, true);

        if (json_last_error() !== JSON_ERROR_NONE || !is_array($parsed)) {
            return response()->json(['error' => 'AI returned invalid JSON.'], 422);
        }

        $normalized = $this->normalizeGeneratedPayload($payload, $parsed);

        $usesPromptToken = filled(trim((string) ($payload['prompt'] ?? '')));
        $usesUploadToken = (bool) $sourceFile;
        $updatedUser = null;

        $material = DB::transaction(function () use ($request, $normalized, $payload, $usesPromptToken, $usesUploadToken, &$updatedUser) {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $this->consumeGenerationTokens($user, $usesPromptToken, $usesUploadToken);

            $material = $user->studyMaterials()->create([
                'title' => $normalized['title'],
                'type' => $normalized['type'],
                'source' => 'ai',
                'progress' => 0,
                'reviewer_content' => $normalized['type'] === 'reviewer' ? $normalized['reviewer_content'] : null,
                'generation_prompt' => $payload['prompt'] ?? '',
            ]);

            $this->syncMaterialItems($material, $normalized);
            $updatedUser = $user->fresh();

            return $material->load(['flashcards', 'quizQuestions']);
        });

        return response()->json(array_merge(
            $this->formatMaterial($material, $request->user()->id),
            ['user_tokens' => $this->formatUserTokens($updatedUser)]
        ), 201);
    }

    private function validateMaterial(Request $request): array
    {
        $payload = $request->validate([
            'title' => ['required', 'string', 'max:1000'],
            'type' => ['required', 'in:flashcards,quiz,reviewer'],
            'progress' => ['nullable', 'integer', 'min:0', 'max:100'],
            'reviewer_content' => ['nullable', 'string', 'max:50000'],
            'flashcards' => ['nullable', 'array'],
            'flashcards.*.front' => ['required_with:flashcards', 'string', 'max:1000'],
            'flashcards.*.back' => ['required_with:flashcards', 'string', 'max:1000'],
            'quiz_questions' => ['nullable', 'array'],
            'quiz_questions.*.question' => ['required_with:quiz_questions', 'string', 'max:1000'],
            'quiz_questions.*.options' => ['required_with:quiz_questions', 'array', 'size:4'],
            'quiz_questions.*.options.*' => ['required_with:quiz_questions', 'string', 'max:1000'],
            'quiz_questions.*.correct_index' => ['required_with:quiz_questions', 'integer', 'min:0', 'max:3'],
        ]);

        if ($payload['type'] === 'flashcards' && count($payload['flashcards'] ?? []) === 0) {
            abort(422, 'Flashcards require at least one card.');
        }

        if ($payload['type'] === 'quiz' && count($payload['quiz_questions'] ?? []) === 0) {
            abort(422, 'Quizzes require at least one question.');
        }

        if ($payload['type'] === 'reviewer' && blank($payload['reviewer_content'] ?? '')) {
            abort(422, 'Reviewers require content.');
        }

        return $payload;
    }

    private function syncMaterialItems(StudyMaterial $material, array $payload): void
    {
        $material->flashcards()->delete();
        $material->quizQuestions()->delete();

        if ($payload['type'] === 'flashcards') {
            foreach ($payload['flashcards'] ?? [] as $index => $flashcard) {
                $material->flashcards()->create([
                    'position' => $index,
                    'front' => $flashcard['front'],
                    'back' => $flashcard['back'],
                ]);
            }
        }

        if ($payload['type'] === 'quiz') {
            foreach ($payload['quiz_questions'] ?? [] as $index => $question) {
                $material->quizQuestions()->create([
                    'position' => $index,
                    'question' => $question['question'],
                    'options' => array_values($question['options']),
                    'correct_index' => $question['correct_index'],
                ]);
            }
        }
    }

    private function formatMaterial(StudyMaterial $material, ?int $viewerId = null): array
    {
        $flashcards = $material->flashcards->map(fn ($card) => [
            'id' => $card->id,
            'front' => $card->front,
            'back' => $card->back,
        ])->values()->all();

        $quizQuestions = $material->quizQuestions->map(fn ($question) => [
            'id' => $question->id,
            'question' => $question->question,
            'options' => $question->options,
            'correct_index' => $question->correct_index,
        ])->values()->all();

        $frontendBase = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');

        return [
            'id' => $material->id,
            'user_id' => $material->user_id,
            'title' => $material->title,
            'type' => $material->type,
            'source' => $material->source,
            'share_token' => $material->share_token,
            'share_url' => $material->share_token ? $frontendBase . '/shared/' . $material->share_token : null,
            'is_public' => (bool) $material->is_public,
            'progress' => $material->progress,
            'reviewer_content' => $material->reviewer_content,
            'flashcards' => $flashcards,
            'quiz_questions' => $quizQuestions,
            'item_count' => match ($material->type) {
                'flashcards' => count($flashcards),
                'quiz' => count($quizQuestions),
                default => max((int) ceil(str_word_count(strip_tags((string) $material->reviewer_content)) / 80), 1),
            },
            'updated_at' => $material->updated_at,
            'can_edit' => $viewerId != null ? ((int) $material->user_id === (int) $viewerId) : false,
        ];
    }

    private function consumeGenerationTokens(User $user, bool $usesPromptToken, bool $usesUploadToken): void
    {
        if ($usesPromptToken && (int) $user->prompt_tokens < self::TEXT_PROMPT_TOKEN_COST) {
            abort(422, 'You are out of text prompt tokens.');
        }

        if ($usesUploadToken && (int) $user->upload_tokens < self::FILE_UPLOAD_TOKEN_COST) {
            abort(422, 'You are out of file upload tokens.');
        }

        if ($usesPromptToken) {
            $user->prompt_tokens = max(0, (int) $user->prompt_tokens - self::TEXT_PROMPT_TOKEN_COST);
        }

        if ($usesUploadToken) {
            $user->upload_tokens = max(0, (int) $user->upload_tokens - self::FILE_UPLOAD_TOKEN_COST);
        }

        $user->save();
    }

    private function formatUserTokens(?User $user): ?array
    {
        if (!$user) {
            return null;
        }

        return [
            'prompt_tokens' => (int) $user->prompt_tokens,
            'upload_tokens' => (int) $user->upload_tokens,
        ];
    }

    private function ownedMaterial(Request $request, StudyMaterial $studyMaterial): StudyMaterial
    {
        abort_unless($studyMaterial->user_id === $request->user()->id, 404);

        return $studyMaterial;
    }

    private function generationPrompt(string $type, ?string $difficulty, ?int $itemCount, ?string $tone): string
    {
        $difficultyInstruction = $difficulty ? "- Difficulty target: {$difficulty}." : '- Difficulty target: medium.';
        $toneInstruction = $tone ? "- Writing tone/style: {$tone}." : '- Writing tone/style: concise and clear.';

        return match ($type) {
            'flashcards' => <<<PROMPT
You create study flashcards. Return only valid JSON.

Schema:
{
  "title": "short title",
  "flashcards": [
    { "front": "question or term", "back": "answer or definition" }
  ]
}

Rules:
- Generate exactly {$itemCount} flashcards.
- Keep each front/back concise and study-friendly.
- {$difficultyInstruction}
- {$toneInstruction}
- No markdown, no commentary, JSON only.
PROMPT,
            'quiz' => <<<PROMPT
You create multiple-choice study quizzes. Return only valid JSON.

Schema:
{
  "title": "short title",
  "quiz_questions": [
    {
      "question": "question text",
      "options": ["option 1", "option 2", "option 3", "option 4"],
      "correct_index": 0
    }
  ]
}

Rules:
- Generate exactly {$itemCount} questions.
- Each question must have exactly 4 options.
- `correct_index` must be 0, 1, 2, or 3.
- {$difficultyInstruction}
- {$toneInstruction}
- No markdown, no commentary, JSON only.
PROMPT,
            default => <<<PROMPT
You create reviewer documents for studying. Return only valid JSON.

Schema:
{
  "title": "short title",
  "reviewer_content": "well-structured reviewer text"
}

Rules:
- Write in clean study-note style using short paragraphs and optional bullet points.
- Do NOT use numbered lists (no "1.", "2)", "3 -", etc.).
- Bullets and essay-style paragraphs are both allowed.
- Keep it clear, compact, and useful for review.
- {$difficultyInstruction}
- {$toneInstruction}
- Plain text only inside the JSON string.
- No markdown fences, no commentary, JSON only.
PROMPT,
        };
    }

    private function normalizeGeneratedPayload(array $requestPayload, array $parsed): array
    {
        $title = trim((string) ($requestPayload['title'] ?: ($parsed['title'] ?? 'Untitled Material')));
        $type = $requestPayload['type'];
        $itemCount = (int) ($requestPayload['item_count'] ?? ($type === 'reviewer' ? 6 : ($type === 'quiz' ? 8 : 10)));

        if ($type === 'flashcards') {
            $flashcards = collect($parsed['flashcards'] ?? [])
                ->filter(fn ($item) => is_array($item) && filled($item['front'] ?? null) && filled($item['back'] ?? null))
                ->map(fn ($item) => [
                    'front' => trim((string) $item['front']),
                    'back' => trim((string) $item['back']),
                ])
                ->take($itemCount)
                ->values()
                ->all();

            abort_if(count($flashcards) === 0, 422, 'AI did not return valid flashcards.');

            return [
                'title' => $title,
                'type' => $type,
                'flashcards' => $flashcards,
            ];
        }

        if ($type === 'quiz') {
            $questions = collect($parsed['quiz_questions'] ?? [])
                ->filter(function ($item) {
                    return is_array($item)
                        && filled($item['question'] ?? null)
                        && is_array($item['options'] ?? null)
                        && count($item['options']) === 4
                        && isset($item['correct_index'])
                        && is_numeric($item['correct_index']);
                })
                ->map(fn ($item) => [
                    'question' => trim((string) $item['question']),
                    'options' => array_map(fn ($option) => trim((string) $option), array_values($item['options'])),
                    'correct_index' => max(0, min(3, (int) $item['correct_index'])),
                ])
                ->take($itemCount)
                ->values()
                ->all();

            abort_if(count($questions) === 0, 422, 'AI did not return valid quiz questions.');

            return [
                'title' => $title,
                'type' => $type,
                'quiz_questions' => $questions,
            ];
        }

        $reviewerContent = trim((string) ($parsed['reviewer_content'] ?? ''));
        // If the model still returns numbered lines, normalize them to non-numbered bullets.
        $reviewerContent = preg_replace('/^\s*\(?\d+\)?\s*[\.\)\-:]\s+/m', '- ', $reviewerContent) ?? $reviewerContent;
        $reviewerContent = preg_replace('/\n{3,}/', "\n\n", $reviewerContent) ?? $reviewerContent;
        abort_if($reviewerContent === '', 422, 'AI did not return reviewer content.');

        return [
            'title' => $title,
            'type' => $type,
            'reviewer_content' => $reviewerContent,
        ];
    }

    private function buildGenerationMessages(array $payload, string $userPrompt, ?UploadedFile $sourceFile): array
    {
        $difficulty = $payload['difficulty'] ?? null;
        $itemCount = (int) ($payload['item_count'] ?? ($payload['type'] === 'reviewer' ? 6 : ($payload['type'] === 'quiz' ? 8 : 10)));
        $tone = $payload['tone'] ?? null;

        $messages = [
            [
                'role' => 'system',
                'content' => $this->generationPrompt($payload['type'], $difficulty, $itemCount, $tone),
            ],
        ];

        if ($sourceFile && str_starts_with((string) $sourceFile->getMimeType(), 'image/')) {
            $messages[] = [
                'role' => 'user',
                'content' => [
                    ['type' => 'text', 'text' => $userPrompt],
                    [
                        'type' => 'image_url',
                        'image_url' => [
                            'url' => $this->fileToDataUrl($sourceFile),
                        ],
                    ],
                ],
            ];

            return $messages;
        }

        $messages[] = [
            'role' => 'user',
            'content' => $userPrompt,
        ];

        return $messages;
    }

    private function buildUserPrompt(array $payload, ?UploadedFile $sourceFile): string
    {
        $basePrompt = trim((string) ($payload['prompt'] ?? ''));
        if (!$sourceFile) {
            return $basePrompt;
        }

        $mimeType = (string) $sourceFile->getMimeType();

        if (str_starts_with($mimeType, 'image/')) {
            return trim($basePrompt !== ''
                ? $basePrompt
                : 'Use the uploaded image as the source material. Extract key facts and generate study content.');
        }

        $extractedText = $this->extractTextFromDocument($sourceFile);

        if ($extractedText === '') {
            abort(422, 'Could not extract readable text from the uploaded file.');
        }

        $prefix = $basePrompt !== ''
            ? $basePrompt . "\n\n"
            : 'Use the uploaded document as the source and generate study material from it.' . "\n\n";

        return $prefix . "Document content:\n" . mb_substr($extractedText, 0, 12000);
    }

    private function extractTextFromDocument(UploadedFile $file): string
    {
        $extension = strtolower((string) $file->getClientOriginalExtension());
        $path = $file->getRealPath();

        if (!$path) {
            return '';
        }

        if ($extension === 'pdf') {
            $parser = new PdfParser();
            $document = $parser->parseFile($path);

            return trim($document->getText());
        }

        if (in_array($extension, ['doc', 'docx'], true)) {
            try {
                $phpWord = IOFactory::load($path);
                $chunks = [];

                foreach ($phpWord->getSections() as $section) {
                    foreach ($section->getElements() as $element) {
                        if (method_exists($element, 'getText')) {
                            $chunks[] = $element->getText();
                        }

                        if (method_exists($element, 'getElements')) {
                            foreach ($element->getElements() as $innerElement) {
                                if (method_exists($innerElement, 'getText')) {
                                    $chunks[] = $innerElement->getText();
                                }
                            }
                        }
                    }
                }

                return trim(implode("\n", array_filter($chunks)));
            } catch (\Throwable $exception) {
                abort(422, 'Unsupported Word document structure. Try .docx or copy-paste the text.');
            }
        }

        return '';
    }

    private function fileToDataUrl(UploadedFile $file): string
    {
        $mimeType = (string) $file->getMimeType();
        $contents = file_get_contents($file->getRealPath());

        return 'data:' . $mimeType . ';base64,' . base64_encode($contents ?: '');
    }

    private function touchRecent(int $userId, int $materialId): void
    {
        DB::table('recent_material_views')->updateOrInsert(
            [
                'user_id' => $userId,
                'study_material_id' => $materialId,
            ],
            [
                'last_viewed_at' => now(),
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );
    }
}