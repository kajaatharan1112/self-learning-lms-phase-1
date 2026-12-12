import type { Session, User } from '@supabase/supabase-js';
import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';

export interface SafeSession {
	session: Session | null;
	user: User | null;
}

const NO_SESSION: SafeSession = { session: null, user: null };

/**
 * `getSession()` only reads the cookie, which the visitor can forge. `getUser()` asks the
 * Supabase Auth server to validate the JWT. Only a session confirmed by `getUser()` counts.
 * With no auth cookie at all this makes no network call.
 */
export async function safeGetSession(supabase: AppSupabaseClient): Promise<SafeSession> {
	const {
		data: { session }
	} = await supabase.auth.getSession();
	if (!session) return NO_SESSION;

	const {
		data: { user },
		error
	} = await supabase.auth.getUser();
	if (error || !user) return NO_SESSION;

	return { session, user };
}
