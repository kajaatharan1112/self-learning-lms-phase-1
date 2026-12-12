import { redirect } from '@sveltejs/kit';
import { signOut } from '#lib/features/auth/data/auth.repository.ts';
import type { RequestHandler } from './$types';

/** POST only (SvelteKit's CSRF origin check applies). Always lands on /login. */
export const POST: RequestHandler = async ({ locals, setHeaders }) => {
	try {
		await signOut(locals.supabase);
	} catch (err) {
		// Cookies are cleared locally even if the Auth server is unreachable.
		console.error('[auth/sign-out] sign-out failed', err);
	}
	// Belt and braces: ask the browser to drop cached pages for this origin too.
	setHeaders({ 'clear-site-data': '"cache"' });
	redirect(303, '/login');
};
