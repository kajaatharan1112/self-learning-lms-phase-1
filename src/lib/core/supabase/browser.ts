import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseConfig } from '#lib/core/config/env.ts';
import type { Database } from './database.types';
import type { AppSupabaseClient } from './types';

let client: AppSupabaseClient | undefined;

/**
 * Browser Supabase client (singleton), sharing the cookie session with the server.
 *
 * Not used by the login milestone: auth runs entirely on the server, which keeps
 * supabase-js (~45 KB gzip) out of the initial bundle. The quiz milestone will import this
 * lazily (dynamic `import()`) for offline sync; never import it from a root layout.
 */
export function getSupabaseBrowserClient(): AppSupabaseClient {
	if (!client) {
		const { url, anonKey } = getSupabaseConfig();
		client = createBrowserClient<Database>(url, anonKey);
	}
	return client;
}
