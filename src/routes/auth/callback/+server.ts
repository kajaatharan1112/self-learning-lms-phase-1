import { redirect } from '@sveltejs/kit';
import { exchangeCodeForSession } from '#lib/features/auth/data/auth.repository.ts';
import { resolveReturnPath } from '#lib/core/auth/return-path.ts';
import type { RequestHandler } from './$types';

/** Google → Supabase → here with `?code=…` (PKCE). Exchange it for a cookie session. */
export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');
	const next = resolveReturnPath(url.searchParams.get('next'));

	if (!code) redirect(303, '/login?error=auth');

	try {
		await exchangeCodeForSession(locals.supabase, code);
	} catch (err) {
		console.error('[auth/callback] code exchange failed', err);
		redirect(303, '/login?error=auth');
	}
	redirect(303, next);
};
