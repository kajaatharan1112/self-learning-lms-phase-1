import { describe, expect, it, vi } from 'vitest';
import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';
import { getProfileById, PROFILE_COLUMNS, toProfile } from './profile.repository';

function fakeClient(result: { data: unknown; error: unknown }) {
	const maybeSingle = vi.fn().mockResolvedValue(result);
	const eq = vi.fn(() => ({ maybeSingle }));
	const select = vi.fn(() => ({ eq }));
	const from = vi.fn(() => ({ select }));
	return { client: { from } as unknown as AppSupabaseClient, from, select, eq };
}

const row = {
	id: 'u1',
	email: 'kavi@uni.lk',
	full_name: 'Kavi Raj',
	avatar_url: 'https://lh3.googleusercontent.com/a',
	role: 'student' as const
};

describe('getProfileById', () => {
	it('selects only the needed columns of the user row', async () => {
		const { client, from, select, eq } = fakeClient({ data: row, error: null });
		const profile = await getProfileById(client, 'u1');
		expect(from).toHaveBeenCalledWith('profiles');
		expect(select).toHaveBeenCalledWith(PROFILE_COLUMNS);
		expect(PROFILE_COLUMNS).not.toContain('*');
		expect(eq).toHaveBeenCalledWith('id', 'u1');
		expect(profile).toEqual({
			id: 'u1',
			email: 'kavi@uni.lk',
			fullName: 'Kavi Raj',
			avatarUrl: 'https://lh3.googleusercontent.com/a',
			role: 'student'
		});
	});

	it('returns null when the row does not exist', async () => {
		const { client } = fakeClient({ data: null, error: null });
		expect(await getProfileById(client, 'u1')).toBeNull();
	});

	it('throws a readable error on failure', async () => {
		const { client } = fakeClient({ data: null, error: { message: 'permission denied' } });
		await expect(getProfileById(client, 'u1')).rejects.toThrow(
			'Could not load profile: permission denied'
		);
	});
});

describe('toProfile', () => {
	it('falls back to the email name when full_name is empty', () => {
		expect(toProfile({ ...row, full_name: '  ' }).fullName).toBe('kavi');
		expect(toProfile({ ...row, full_name: null }).fullName).toBe('kavi');
	});
});
