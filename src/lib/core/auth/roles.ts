import type { AppRole } from '#lib/core/supabase/database.types.ts';

export type { AppRole };

export const isTeacher = (role: AppRole | null | undefined): boolean => role === 'teacher';

export function hasRole(role: AppRole | null | undefined, required: AppRole): boolean {
	// A teacher can open everything a student can; a student cannot open teacher pages.
	if (required === 'student') return role === 'student' || role === 'teacher';
	return role === required;
}
