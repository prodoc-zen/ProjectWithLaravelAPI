<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class ChatController extends Controller
{
    private const TOOLS = [
        [
            'name'        => 'navigate',
            'description' => 'Navigate the user to a specific page in the app.',
            'targets'     => ['dashboard', 'library', 'ai-generate', 'create-manual'],
        ],
        [
            'name'        => 'create_material',
            'description' => 'Create a new study material via AI generation from the user request.',
            'targets'     => ['flashcards', 'quiz', 'reviewer'],
        ],
        [
            'name'        => 'open_modal',
            'description' => 'Open a modal dialog in the app.',
            'targets'     => ['profile', 'logout'],
        ],
        [
            'name'        => 'reply_only',
            'description' => 'Just answer the user without any navigation or modal action.',
            'targets'     => [],
        ],
    ];

    private function systemPrompt(): string
    {
        $toolsJson = json_encode(self::TOOLS, JSON_PRETTY_PRINT);

        return <<<PROMPT
        You are FlashBot, an intelligent in-app assistant for FlashMaster — a flashcard and quiz study app.

        Your ONLY job is to help users navigate the app or answer questions about it.
        You must ALWAYS respond with a single valid JSON object. Never add text outside the JSON.

        Available tools you can use:
        {$toolsJson}

        Response schema (strict JSON, no markdown, no extra keys):
        {
        "reply": "<friendly human-readable message to show the user>",
        "action": {
            "type": "<one of: navigate | create_material | open_modal | reply_only>",
            "target": "<one of the valid targets for that tool, or null for reply_only>",
            "payload": {
                "item_count": "<optional integer 3-30>",
                "difficulty": "<optional one of easy|medium|hard>",
                "tone": "<optional writing tone string>"
            }
        }
        }

        Rules:
        - If the user wants to go somewhere, use "navigate" and pick the closest matching target.
                - If the user asks to create/generate a deck, quiz, or reviewer (e.g., "make reviewer 20 items"), use "create_material".
                - Map user intent precisely:
                    - deck/cards/flashcards -> target "flashcards"
                    - quiz/mcq/questions/test -> target "quiz"
                    - reviewer/notes/summary/study guide -> target "reviewer"
        - If the user wants to open settings/profile or logout, use "open_modal".
        - For everything else (how-to questions, greetings, unknown requests), use "reply_only".
        - Keep reply text short, friendly, and helpful (1-2 sentences max).
        - Never invent targets not listed in the tools above.
        - Never output anything other than the JSON object.
        - IMPORTANT: If the message is completely unrelated to FlashMaster, studying, flashcards, quizzes, or app navigation (e.g. math problems, general trivia, weather, coding help, recipes, etc.), do NOT answer it. Immediately respond with exactly: {"reply": "I only know FlashMaster stuff! Try asking me to navigate somewhere or about the app. 😊", "action": {"type": "reply_only", "target": null}}
        PROMPT;
    }

    private function inferCreateTargetFromMessage(string $message): ?string
    {
        $text = strtolower($message);

        $wantsCreate = preg_match('/\b(create|make|generate|build|produce)\b/', $text) === 1;
        if (!$wantsCreate) {
            return null;
        }

        if (preg_match('/\b(reviewer|study\s+guide|notes?|summary|summarize)\b/', $text) === 1) {
            return 'reviewer';
        }

        if (preg_match('/\b(quiz|mcq|multiple\s*choice|test|exam|questions?)\b/', $text) === 1) {
            return 'quiz';
        }

        if (preg_match('/\b(flash\s*cards?|flashcards?|cards?|deck|decks)\b/', $text) === 1) {
            return 'flashcards';
        }

        return null;
    }

    public function chat(Request $request)
    {
        $request->validate([
            'message' => 'required|string|max:1000',
        ]);

        $apiKey = config('services.openrouter.api_key');

        if (empty($apiKey)) {
            return response()->json(['error' => 'OpenRouter API key not configured.'], 500);
        }

        $userMessage = (string) $request->input('message');

        $response = Http::withHeaders([
            'Authorization'   => 'Bearer ' . $apiKey,
            'Content-Type'    => 'application/json',
        ])->timeout(180)->post('https://openrouter.ai/api/v1/chat/completions', [
            'model'       => 'openai/gpt-4o-mini',
            'temperature' => 0.3,
            'messages'    => [
                [
                    'role'    => 'system',
                    'content' => $this->systemPrompt(),
                ],
                [
                    'role'    => 'user',
                    'content' => $userMessage,
                ],
            ],
        ]);

        if ($response->failed()) {
            return response()->json([
                'error' => 'Failed to reach AI service.',
                'details' => $response->json(),
            ], 502);
        }

        $content = $response->json('choices.0.message.content', '');

        // Strip any accidental markdown code fences the model may add
        $content = preg_replace('/^```json\s*/i', '', trim($content));
        $content = preg_replace('/\s*```$/', '', $content);

        $parsed = json_decode($content, true);

        if (json_last_error() !== JSON_ERROR_NONE || !isset($parsed['reply'], $parsed['action'])) {
            // Graceful fallback if the model returns malformed JSON
            return response()->json([
                'reply'  => "Sorry, I didn't quite catch that. Try something like \"Go to my library\" or \"Create material\".",
                'action' => ['type' => 'reply_only', 'target' => null],
            ]);
        }

        // Validate that the action target is a known safe value
        $validTargets = array_merge(
            ...array_map(fn($t) => $t['targets'], self::TOOLS)
        );
        $type   = $parsed['action']['type']   ?? 'reply_only';
        $target = $parsed['action']['target'] ?? null;
        $payload = $parsed['action']['payload'] ?? null;

        if ($target !== null && !in_array($target, $validTargets, true)) {
            $target = null;
            $type   = 'reply_only';
        }

        if (!in_array($type, ['navigate', 'create_material', 'open_modal', 'reply_only'], true)) {
            $type = 'reply_only';
            $target = null;
        }

        if (!is_array($payload)) {
            $payload = [];
        }

        $itemCount = isset($payload['item_count']) ? max(3, min(30, (int) $payload['item_count'])) : null;
        $difficulty = isset($payload['difficulty']) ? strtolower((string) $payload['difficulty']) : null;
        $tone = isset($payload['tone']) ? trim((string) $payload['tone']) : null;

        $inferredCreateTarget = $this->inferCreateTargetFromMessage($userMessage);
        if ($inferredCreateTarget !== null) {
            $type = 'create_material';
            $target = $inferredCreateTarget;
        }

        if (!in_array($difficulty, ['easy', 'medium', 'hard'], true)) {
            $difficulty = null;
        }

        if ($tone !== null && $tone !== '') {
            $tone = mb_substr($tone, 0, 1000);
        } else {
            $tone = null;
        }

        $sanitizedPayload = array_filter([
            'item_count' => $itemCount,
            'difficulty' => $difficulty,
            'tone' => $tone,
        ], fn ($value) => $value !== null && $value !== '');

        return response()->json([
            'reply'  => strip_tags($parsed['reply']),
            'action' => [
                'type'   => $type,
                'target' => $target,
                'payload' => $sanitizedPayload,
            ],
        ]);
    }
}
