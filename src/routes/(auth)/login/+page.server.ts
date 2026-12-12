import { fail, redirect } from '@sveltejs/kit';
import { startGoogleSignIn } from '#lib/features/auth/data/auth.repository.ts';
import { toSafeReturnPath } from '#lib/core/auth/return-path.ts';
import { getSupabaseConfig } from '#lib/core/config/env.ts';
import type { Actions, PageServerLoad } from './$types';

const ERROR_MESSAGES: Record<string, string | undefined> = {
	auth: 'Google sign-in did not finish. Please try again.',
	config: 'Sign-in is not configured yet. Ask your teacher.'
};

// Signed-in visitors never reach this load: hooks.server.ts redirects them (guest-only group).
export const load: PageServerLoad = ({ url }) => {
	const code = url.searchParams.get('error');
	return {
		next: toSafeReturnPath(url.searchParams.get('next')),
		error: code ? (ERROR_MESSAGES[code] ?? ERROR_MESSAGES.auth) : null
	};
};

export const actions: Actions = {
	google: async ({ locals, url, request }) => {
		const form = await request.formData();
		const rawNext = form.get('next');
		const next = toSafeReturnPath(typeof rawNext === 'string' ? rawNext : null);
		const callback = new URL('/auth/callback', url.origin);
		if (next) callback.searchParams.set('next', next);

		let oauthUrl: string;
		try {
			oauthUrl = await startGoogleSignIn(locals.supabase, callback.toString());
		} catch (err) {
			console.error('[login] could not start Google sign-in', err);
			return fail(503, { error: 'Could not reach the sign-in service. Check your connection.' });
		}
		// SvelteKit 3 blocks external redirects unless allow-listed: only the Supabase Auth origin.
		redirect(303, oauthUrl, { external: [new URL(getSupabaseConfig().url).origin] });
	}
};
