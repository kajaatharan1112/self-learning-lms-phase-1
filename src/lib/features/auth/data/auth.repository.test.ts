import { describe, expect, it, vi } from 'vitest';
import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';
import { AuthError, exchangeCodeForSession, signOut, startGoogleSignIn } from './auth.repository';

function fakeAuth(auth: Record<string, unknown>) {
	return { auth } as unknown as AppSupabaseClient;
}

describe('startGoogleSignIn', () => {
	it('asks Supabase for a Google URL with the callback as redirect', async () => {
		const signInWithOAuth = vi
			.fn()
			.mockResolvedValue({ data: { url: 'https://accounts.google.com/o' }, error: null });
		const url = await startGoogleSignIn(
			fakeAuth({ signInWithOAuth }),
			'https://lms.test/auth/callback'
		);
		expect(url).toBe('https://accounts.google.com/o');
		expect(signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: {
				redirectTo: 'https://lms.test/auth/callback',
				queryParams: { prompt: 'select_account' }
			}
		});
	});

	it('throws AuthError when Supabase fails', async () => {
		const signInWithOAuth = vi
			.fn()
			.mockResolvedValue({ data: { url: null }, error: { message: 'provider disabled' } });
		await expect(startGoogleSignIn(fakeAuth({ signInWithOAuth }), 'x')).rejects.toMatchObject({
			name: 'AuthError',
			code: 'oauth_start_failed',
			message: 'provider disabled'
		});
	});
});

describe('exchangeCodeForSession', () => {
	it('exchanges the code', async () => {
		const exchange = vi.fn().mockResolvedValue({ error: null });
		await exchangeCodeForSession(fakeAuth({ exchangeCodeForSession: exchange }), 'abc');
		expect(exchange).toHaveBeenCalledWith('abc');
	});

	it('throws on an invalid code', async () => {
		const exchange = vi.fn().mockResolvedValue({ error: { message: 'invalid grant' } });
		await expect(
			exchangeCodeForSession(fakeAuth({ exchangeCodeForSession: exchange }), 'bad')
		).rejects.toBeInstanceOf(AuthError);
	});
});

describe('signOut', () => {
	it('signs out this device only', async () => {
		const fn = vi.fn().mockResolvedValue({ error: null });
		await signOut(fakeAuth({ signOut: fn }));
		expect(fn).toHaveBeenCalledWith({ scope: 'local' });
	});
});
