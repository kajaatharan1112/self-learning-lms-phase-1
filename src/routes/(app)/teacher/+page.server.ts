import { requireRole } from '#lib/core/auth/guards.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { profile } = await parent();
	requireRole(profile.role, 'teacher');
	return {};
};
