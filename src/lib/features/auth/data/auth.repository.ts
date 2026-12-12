import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';

/**
 * Auth data layer: the only place that calls `supabase.auth.*` for sign-in/out flows.
 * Every function takes the client as an argument (created per request by core), so the same
 * code runs on the server and can be unit-tested with a fake client.
 */

export class AuthError extends Error {
	constructor(
		message: string,
		readonly code: 'oauth_start_failed' | 'code_exchange_failed' | 'sign_out_failed'
	) {
		super(message);
		this.name = 'AuthError';
	}
}

/** Starts Google sign-in (PKCE). Returns the Google consent URL to redirect the browser to. */
export async function startGoogleSignIn(
	supabase: AppSupabaseClient,
	redirectTo: string
): Promise<string> {
	const { data, error } = await supabase.auth.signInWithOAuth({
		provider: 'google',
		options: { redirectTo, queryParams: { prompt: 'select_account' } }
	});
	if (error || !data.url) {
		throw new AuthError(error?.message ?? 'No OAuth URL returned', 'oauth_start_failed');
	}
	return data.url;
}

/** Exchanges the one-time `code` from the OAuth callback for a cookie session. */
export async function exchangeCodeForSession(
	supabase: AppSupabaseClient,
	code: string
): Promise<void> {
	const { error } = await supabase.auth.exchangeCodeForSession(code);
	if (error) throw new AuthError(error.message, 'code_exchange_failed');
}

export async function signOut(supabase: AppSupabaseClient): Promise<void> {
	// `local` clears this browser's session only, not the student's other devices.
	const { error } = await supabase.auth.signOut({ scope: 'local' });
	if (error) throw new AuthError(error.message, 'sign_out_failed');
}
