import { describe, expect, it } from 'vitest';
import { loginUrlFor, resolveReturnPath, toSafeReturnPath } from './return-path';

describe('toSafeReturnPath', () => {
	it.each([
		['/', '/'],
		['/teacher', '/teacher'],
		['/quiz/1?tab=2#q3', '/quiz/1?tab=2#q3'],
		['/a/../teacher', '/teacher']
	])('accepts in-app path %s', (input, expected) => {
		expect(toSafeReturnPath(input)).toBe(expected);
	});

	it.each([
		[null],
		[undefined],
		[''],
		['teacher'],
		['https://evil.example/'],
		['//evil.example/path'],
		['/\\evil.example'],
		['\\\\evil.example'],
		['/ok\nSet-Cookie: x=1'],
		['/ok\u0000'],
		['javascript:alert(1)'],
		['/auth/callback?code=x'],
		['/login'],
		['/login?next=/teacher']
	])('rejects %j', (input) => {
		expect(toSafeReturnPath(input)).toBeNull();
	});
});

describe('resolveReturnPath', () => {
	it('falls back to the dashboard', () => {
		expect(resolveReturnPath('https://evil.example')).toBe('/');
		expect(resolveReturnPath('/teacher')).toBe('/teacher');
	});
});

describe('loginUrlFor', () => {
	it('carries the protected path as ?next', () => {
		expect(loginUrlFor({ pathname: '/teacher', search: '?x=1' })).toBe(
			'/login?next=%2Fteacher%3Fx%3D1'
		);
	});

	it('omits ?next for the dashboard', () => {
		expect(loginUrlFor({ pathname: '/', search: '' })).toBe('/login');
	});
});
