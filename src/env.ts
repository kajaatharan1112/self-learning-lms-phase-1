import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Environment variables (SvelteKit 3: declared here, imported from `$app/env/public`).
 *
 * Both values are public by design: the anon key only works through Row Level Security.
 * They are inlined at build time (`static: true`), so set them in Vercel for each environment
 * and in `.env.local` for local development.
 *
 * A missing value does not fail the build: `core/config/env.ts` throws a clear error the
 * first time Supabase is actually used. This keeps CI builds and the offline shell working
 * without real credentials.
 */
const optional = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		static: true,
		schema: optional,
		description: 'Supabase project URL, e.g. https://<ref>.supabase.co'
	},
	PUBLIC_SUPABASE_ANON_KEY: {
		public: true,
		static: true,
		schema: optional,
		description: 'Supabase anon (publishable) key. Safe for the browser; RLS protects data.'
	}
});
