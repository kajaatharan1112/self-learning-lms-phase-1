import { redirect } from '@sveltejs/kit';
import { signOut } from '#lib/features/auth/data/auth.repository.ts';
import type { RequestHandler } from './$types';

/** POST only (SvelteKit's CSRF origin check applies). Always lands on /login. */
export const POST: RequestHandler = async ({ locals }) => {
	try {
		await signOut(locals.supabase);
	} catch (err) {
		// Cookies are cleared locally even if the Auth server is unreachable.
		console.error('[auth/sign-out] sign-out failed', err);
	}
	redirect(303, '/login');
};
