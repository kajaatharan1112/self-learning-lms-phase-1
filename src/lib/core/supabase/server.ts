import { createServerClient } from '@supabase/ssr';
import type { Cookies } from '@sveltejs/kit';
import { getSupabaseConfig } from '#lib/core/config/env.ts';
import type { Database } from './database.types';
import type { AppSupabaseClient } from './types';

/**
 * Per-request Supabase client for server code (hooks, load functions, actions, endpoints).
 * The session lives in HTTP-only-capable cookies managed by `@supabase/ssr`; the PKCE
 * code verifier for Google sign-in is stored the same way, so the OAuth flow never needs
 * Supabase JS in the browser bundle.
 */
export function createSupabaseServerClient(cookies: Cookies): AppSupabaseClient {
	const { url, anonKey } = getSupabaseConfig();
	return createServerClient<Database>(url, anonKey, {
		auth: { flowType: 'pkce' },
		cookies: {
			getAll: () => cookies.getAll(),
			setAll: (cookiesToSet) => {
				for (const { name, value, options } of cookiesToSet) {
					cookies.set(name, value, { ...options, path: '/' });
				}
			}
		}
	});
}
