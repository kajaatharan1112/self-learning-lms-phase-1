import type { Session, User } from '@supabase/supabase-js';
import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			supabase: AppSupabaseClient;
			/** Validated session (see core/auth/session.ts). Memoised per request. */
			safeGetSession: () => Promise<{ session: Session | null; user: User | null }>;
		}
		interface Error {
			message: string;
		}
	}
}

export {};
