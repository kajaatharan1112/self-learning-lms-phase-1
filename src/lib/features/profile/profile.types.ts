import type { AppRole } from '#lib/core/supabase/database.types.ts';

/** View model used by the UI. Components see camelCase, never raw table rows. */
export interface Profile {
	id: string;
	email: string;
	fullName: string;
	avatarUrl: string | null;
	role: AppRole;
}
