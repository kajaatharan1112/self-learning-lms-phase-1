import { isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { enforceAuth, isGuestOnlyRoute, isProtectedRoute, requireRole } from './guards';

function thrown(fn: () => void): unknown {
	try {
		fn();
	} catch (err) {
		return err;
	}
	return undefined;
}

describe('route groups', () => {
	it('classifies route ids', () => {
		expect(isProtectedRoute('/(app)')).toBe(true);
		expect(isProtectedRoute('/(app)/teacher')).toBe(true);
		expect(isProtectedRoute('/(auth)/login')).toBe(false);
		expect(isProtectedRoute('/offline')).toBe(false);
		expect(isProtectedRoute(null)).toBe(false);
		expect(isGuestOnlyRoute('/(auth)/login')).toBe(true);
	});
});

describe('enforceAuth', () => {
	const url = (path: string) => new URL(path, 'https://lms.test');

	it('redirects anonymous visitors of protected routes to /login with next', () => {
		const err = thrown(() =>
			enforceAuth({ routeId: '/(app)/teacher', url: url('/teacher'), signedIn: false })
		);
		expect(isRedirect(err) && err.status === 303 && err.location).toBe('/login?next=%2Fteacher');
	});

	it('lets signed-in users through protected routes', () => {
		expect(thrown(() => enforceAuth({ routeId: '/(app)', url: url('/'), signedIn: true }))).toBe(
			undefined
		);
	});

	it('lets anonymous visitors see the login page and public routes', () => {
		expect(
			thrown(() => enforceAuth({ routeId: '/(auth)/login', url: url('/login'), signedIn: false }))
		).toBe(undefined);
		expect(
			thrown(() => enforceAuth({ routeId: '/offline', url: url('/offline'), signedIn: false }))
		).toBe(undefined);
	});

	it('sends signed-in users away from /login to a safe next path', () => {
		const ok = thrown(() =>
			enforceAuth({ routeId: '/(auth)/login', url: url('/login?next=/teacher'), signedIn: true })
		);
		expect(isRedirect(ok) && ok.location).toBe('/teacher');

		const evil = thrown(() =>
			enforceAuth({
				routeId: '/(auth)/login',
				url: url('/login?next=//evil.example'),
				signedIn: true
			})
		);
		expect(isRedirect(evil) && evil.location).toBe('/');
	});
});

describe('requireRole', () => {
	it('allows teachers into teacher pages', () => {
		expect(thrown(() => requireRole('teacher', 'teacher'))).toBe(undefined);
	});

	it('returns 403 for students and missing roles', () => {
		for (const role of ['student', null, undefined] as const) {
			const err = thrown(() => requireRole(role, 'teacher'));
			expect(isHttpError(err) && err.status).toBe(403);
		}
	});

	it('treats teachers as able to open student pages', () => {
		expect(thrown(() => requireRole('teacher', 'student'))).toBe(undefined);
	});
});
