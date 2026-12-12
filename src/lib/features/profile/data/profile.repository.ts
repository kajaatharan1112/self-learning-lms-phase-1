import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';
import type { Database } from '#lib/core/supabase/database.types.ts';
import type { Profile } from '../profile.types';

type ProfileRow = Pick<
	Database['public']['Tables']['profiles']['Row'],
	'id' | 'email' | 'full_name' | 'avatar_url' | 'role'
>;

/** Only the columns the UI needs (low-bandwidth rule: never `select('*')`). */
export const PROFILE_COLUMNS = 'id, email, full_name, avatar_url, role';

export function toProfile(row: ProfileRow): Profile {
	return {
		id: row.id,
		email: row.email,
		fullName: row.full_name?.trim() || row.email.split('@')[0] || row.email,
		avatarUrl: row.avatar_url,
		role: row.role
	};
}

/**
 * Reads the signed-in user's profile. RLS allows a user to read only their own row
 * (teachers can read all). Returns `null` when the row does not exist yet.
 */
export async function getProfileById(
	supabase: AppSupabaseClient,
	userId: string
): Promise<Profile | null> {
	const { data, error } = await supabase
		.from('profiles')
		.select(PROFILE_COLUMNS)
		.eq('id', userId)
		.maybeSingle<ProfileRow>();
	if (error) throw new Error(`Could not load profile: ${error.message}`);
	return data ? toProfile(data) : null;
}
