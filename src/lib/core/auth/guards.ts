import { error, redirect } from '@sveltejs/kit';
import { hasRole, type AppRole } from './roles';
import { loginUrlFor, resolveReturnPath } from './return-path';

/** Route ids (SvelteKit route groups) that need a signed-in user. */
export const PROTECTED_GROUP = '/(app)';
/** Route ids that a signed-in user should not see (e.g. the login page). */
export const GUEST_ONLY_GROUP = '/(auth)';

export function isProtectedRoute(routeId: string | null): boolean {
	return routeId?.startsWith(PROTECTED_GROUP) ?? false;
}

export function isGuestOnlyRoute(routeId: string | null): boolean {
	return routeId?.startsWith(GUEST_ONLY_GROUP) ?? false;
}

interface GuardInput {
	routeId: string | null;
	url: URL;
	signedIn: boolean;
}

/**
 * Central auth guard, run from `hooks.server.ts` for every request, so a protected page can
 * never render (or leak data through a parallel `load`) without a validated session.
 * Throws a SvelteKit redirect; returns nothing when the request may continue.
 */
export function enforceAuth({ routeId, url, signedIn }: GuardInput): void {
	if (!signedIn && isProtectedRoute(routeId)) {
		redirect(303, loginUrlFor(url));
	}
	if (signedIn && isGuestOnlyRoute(routeId)) {
		redirect(303, resolveReturnPath(url.searchParams.get('next')));
	}
}

/** Role guard for a page's server `load`. 403 rather than a redirect: the user is signed in. */
export function requireRole(role: AppRole | null | undefined, required: AppRole): void {
	if (!hasRole(role, required)) {
		error(403, 'This page is only for teachers.');
	}
}
