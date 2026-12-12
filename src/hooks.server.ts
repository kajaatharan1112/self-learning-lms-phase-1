import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { createSupabaseServerClient } from '#lib/core/supabase/server.ts';
import { safeGetSession, type SafeSession } from '#lib/core/auth/session.ts';
import { enforceAuth } from '#lib/core/auth/guards.ts';

/** 1. A per-request Supabase client bound to the request cookies. */
const supabase: Handle = async ({ event, resolve }) => {
	// Lazy: the offline page and static routes never touch Supabase (or need its config).
	let client: App.Locals['supabase'] | undefined;
	Object.defineProperty(event.locals, 'supabase', {
		get: () => (client ??= createSupabaseServerClient(event.cookies)),
		enumerable: true
	});

	let memo: Promise<SafeSession> | undefined;
	event.locals.safeGetSession = () => (memo ??= safeGetSession(event.locals.supabase));

	return resolve(event, {
		// supabase-js needs these headers to set cookies on the response.
		filterSerializedResponseHeaders: (name) =>
			name === 'content-range' || name === 'x-supabase-api-version'
	});
};

/** 2. Central route guard: protected `(app)` group and guest-only `(auth)` group. */
const guard: Handle = async ({ event, resolve }) => {
	const routeId = event.route.id;
	if (routeId?.startsWith('/(app)') || routeId?.startsWith('/(auth)')) {
		const { user } = await event.locals.safeGetSession();
		enforceAuth({ routeId, url: event.url, signedIn: user !== null });
	}
	const response = await resolve(event);
	if (routeId?.startsWith('/(app)')) {
		// Personal pages: never store them in shared caches (the service worker keeps its own copy).
		response.headers.set('cache-control', 'private, no-store');
	}
	return response;
};

export const handle = sequence(supabase, guard);
