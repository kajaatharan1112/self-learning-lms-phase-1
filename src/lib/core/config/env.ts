import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';

export interface SupabaseConfig {
	url: string;
	anonKey: string;
}

/** Pure validator, exported for tests. */
export function parseSupabaseConfig(url: string, anonKey: string): SupabaseConfig {
	const missing: string[] = [];
	if (!/^https?:\/\/\S+$/.test(url)) missing.push('PUBLIC_SUPABASE_URL');
	if (anonKey.length < 10) missing.push('PUBLIC_SUPABASE_ANON_KEY');
	if (missing.length > 0) {
		throw new Error(
			`Supabase is not configured: set ${missing.join(' and ')} in .env.local (local) or in the Vercel project settings.`
		);
	}
	return { url, anonKey };
}

export function getSupabaseConfig(): SupabaseConfig {
	return parseSupabaseConfig(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY);
}
