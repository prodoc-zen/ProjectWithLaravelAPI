<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

class AuthController extends Controller
{
    private const DEFAULT_PROMPT_TOKENS = 25;
    private const DEFAULT_UPLOAD_TOKENS = 10;

    //
    public function user(Request $request)
    {
        return response()->json($this->formatUserPayload($request->user()), 200);
    }
    public function register(Request $request)
    {
        $fields = $request->validate([
            'name' => 'required|string',
            'email' => 'required|string|unique:users,email',
            'password' => 'required|string|confirmed'
        ]);

        $user = User::create([
            'name' => $fields['name'],
            'email' => $fields['email'],
            'password' => bcrypt($fields['password'])
        ]);

        $token = $user->createToken('myapptoken')->plainTextToken;

        $response = [
            'user' => $this->formatUserPayload($user),
            'token' => $token
        ];

        return response($response, 201);
    }

    public function login(Request $request)
    {
        $fields = $request->validate([
            'email' => 'required|string',
            'password' => 'required|string'
        ]);

        $user = User::where('email', $fields['email'])->first();

        if (!$user || !Hash::check($fields['password'], $user->password)) {
            return response()->json([
                'message' => 'Bad credentials'
            ], 401);
        }

        $token = $user->createToken('myapptoken')->plainTextToken;

        $response = [
            'user' => $this->formatUserPayload($user),
            'token' => $token
        ];

        return response()->json($response, 200);
    }

    public function sendPasswordResetCode(Request $request)
    {
        $fields = $request->validate([
            'email' => 'required|email',
        ]);

        $user = User::where('email', $fields['email'])->first();
        if (!$user) {
            return response()->json([
                'message' => 'No account found for that email address.'
            ], 404);
        }

        $code = (string) random_int(100000, 999999);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => hash('sha256', $code),
                'created_at' => now(),
            ]
        );

        Mail::raw(
            "Hi {$user->name},\n\nYour FlashMaster password reset code is: {$code}\n\nThis code expires in 10 minutes.\n\nIf you did not request this, you can ignore this email.",
            function ($message) use ($user) {
                $message->to($user->email)
                    ->subject('FlashMaster Password Reset Code');
            }
        );

        return response()->json([
            'message' => 'We sent a 6-digit reset code to your email.'
        ], 200);
    }

    public function verifyPasswordResetCode(Request $request)
    {
        $fields = $request->validate([
            'email' => 'required|email',
            'code' => 'required|digits:6',
        ]);

        $record = DB::table('password_reset_tokens')->where('email', $fields['email'])->first();
        if (!$record) {
            return response()->json([
                'message' => 'Invalid or expired reset code.'
            ], 422);
        }

        $createdAt = $record->created_at ? \Carbon\Carbon::parse($record->created_at) : null;
        $expiresAt = now()->subMinutes(10);
        if (!$createdAt || $createdAt->lt($expiresAt)) {
            DB::table('password_reset_tokens')->where('email', $fields['email'])->delete();
            return response()->json([
                'message' => 'Reset code expired. Request a new one.'
            ], 422);
        }

        if (!hash_equals($record->token, hash('sha256', $fields['code']))) {
            return response()->json([
                'message' => 'Invalid reset code.'
            ], 422);
        }

        return response()->json([
            'message' => 'Code verified.'
        ], 200);
    }

    public function resetPasswordWithCode(Request $request)
    {
        $fields = $request->validate([
            'email' => 'required|email',
            'code' => 'required|digits:6',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $record = DB::table('password_reset_tokens')->where('email', $fields['email'])->first();
        if (!$record) {
            return response()->json([
                'message' => 'Invalid or expired reset code.'
            ], 422);
        }

        $createdAt = $record->created_at ? \Carbon\Carbon::parse($record->created_at) : null;
        $expiresAt = now()->subMinutes(10);
        if (!$createdAt || $createdAt->lt($expiresAt)) {
            DB::table('password_reset_tokens')->where('email', $fields['email'])->delete();
            return response()->json([
                'message' => 'Reset code expired. Request a new one.'
            ], 422);
        }

        if (!hash_equals($record->token, hash('sha256', $fields['code']))) {
            return response()->json([
                'message' => 'Invalid reset code.'
            ], 422);
        }

        $user = User::where('email', $fields['email'])->first();
        if (!$user) {
            return response()->json([
                'message' => 'No account found for that email address.'
            ], 404);
        }

        $user->password = bcrypt($fields['password']);
        $user->save();

        DB::table('password_reset_tokens')->where('email', $fields['email'])->delete();

        return response()->json([
            'message' => 'Password reset successful. You can now log in.'
        ], 200);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logged out successfully.'
        ], 200);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $fields = $request->validate([
            'name' => 'required|string|min:2|max:255',
            'current_password' => 'nullable|string|required_with:password',
            'password' => 'nullable|string|min:8|confirmed',
        ]);

        if (!empty($fields['password'])) {
            if (!Hash::check($fields['current_password'] ?? '', $user->password)) {
                return response()->json([
                    'message' => 'Current password is incorrect.'
                ], 422);
            }

            $user->password = bcrypt($fields['password']);
        }

        $user->name = $fields['name'];
        $user->save();

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => $this->formatUserPayload($user)
        ], 200);
    }

    public function redirectToGoogle()
    {
        return Socialite::driver('google')
            ->stateless()
            ->redirect();
    }

    public function handleGoogleCallback(Request $request)
    {
        $frontendBase = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');

        try {
            $googleUser = Socialite::driver('google')
                ->stateless()
                ->user();

            $user = User::where('google_id', $googleUser->getId())
                ->orWhere('email', $googleUser->getEmail())
                ->first();

            if (!$user) {
                $user = User::create([
                    'name' => $googleUser->getName() ?: 'Google User',
                    'email' => $googleUser->getEmail(),
                    'google_id' => $googleUser->getId(),
                    'avatar' => $googleUser->getAvatar(),
                    'email_verified_at' => now(),
                    'password' => bcrypt(Str::random(32)),
                ]);
            } else {
                $user->google_id = $user->google_id ?: $googleUser->getId();
                if (!$user->email_verified_at) {
                    $user->email_verified_at = now();
                }
                if ($googleUser->getAvatar()) {
                    $user->avatar = $googleUser->getAvatar();
                }
                $user->save();
            }

            $token = $user->createToken('myapptoken')->plainTextToken;

            return redirect()->away($frontendBase . '/auth/google/callback?token=' . urlencode($token));
        } catch (\Throwable $exception) {
            return redirect()->away($frontendBase . '/auth/google/callback?error=' . urlencode('Google sign-in failed. Please try again.'));
        }
    }

    private function formatUserPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'avatar' => $user->avatar,
            'prompt_tokens' => (int) ($user->prompt_tokens ?? self::DEFAULT_PROMPT_TOKENS),
            'upload_tokens' => (int) ($user->upload_tokens ?? self::DEFAULT_UPLOAD_TOKENS),
        ];
    }
}
