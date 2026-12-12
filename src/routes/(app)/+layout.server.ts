import { error } from '@sveltejs/kit';
import { getProfileById } from '#lib/features/profile/data/profile.repository.ts';
import type { LayoutServerLoad } from './$types';

// hooks.server.ts already redirected anonymous visitors; this load only reads data.
export const load: LayoutServerLoad = async ({ locals }) => {
	const { user } = await locals.safeGetSession();
	if (!user) error(401, 'Please sign in.');

	const profile = await getProfileById(locals.supabase, user.id);
	if (!profile) {
		// The profile row is created by a database trigger on sign-up; it should always exist.
		error(500, 'Your profile is not ready yet. Please sign out and sign in again.');
	}
	return { profile };
};
