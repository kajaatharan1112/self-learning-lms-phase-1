// eslint-disable-next-line no-control-regex -- rejecting control characters is the point (redirect injection guard)
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

/** Fixed parse base: only root-relative input reaches the parser, so the result can't leave it. */
const INTERNAL_BASE = 'https://app.invalid';

export const DEFAULT_RETURN_PATH = '/';

/** Paths that must never be a post-login destination (would loop or re-trigger auth). */
const BLOCKED_PREFIXES = ['/auth/', '/login'];

/**
 * Post-login return path guard (same rules as the HRMS `toSafeInternalPath`).
 * Accepts only a root-relative in-app path; rejects absolute, protocol-relative and external
 * URLs, backslashes, control characters, and the auth routes themselves. Returns `null` when
 * the value is unsafe so callers can choose a fallback.
 */
export function toSafeReturnPath(value: string | null | undefined): string | null {
	if (
		!value ||
		!value.startsWith('/') ||
		value.startsWith('//') ||
		value.includes('\\') ||
		CONTROL_CHARS.test(value)
	) {
		return null;
	}
	let parsed: URL;
	try {
		parsed = new URL(value, INTERNAL_BASE);
	} catch {
		return null;
	}
	if (parsed.origin !== INTERNAL_BASE) return null;
	if (BLOCKED_PREFIXES.some((p) => parsed.pathname === p || parsed.pathname.startsWith(p))) {
		return null;
	}
	return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/** `toSafeReturnPath` with the dashboard as fallback. */
export function resolveReturnPath(value: string | null | undefined): string {
	return toSafeReturnPath(value) ?? DEFAULT_RETURN_PATH;
}

/** Builds `/login?next=…` for a protected URL the visitor tried to open. */
export function loginUrlFor(url: Pick<URL, 'pathname' | 'search'>): string {
	const next = toSafeReturnPath(`${url.pathname}${url.search}`);
	return next && next !== DEFAULT_RETURN_PATH
		? `/login?next=${encodeURIComponent(next)}`
		: '/login';
}
