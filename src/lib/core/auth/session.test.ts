import { describe, expect, it, vi } from 'vitest';
import type { AppSupabaseClient } from '#lib/core/supabase/types.ts';
import { safeGetSession } from './session';

function fakeClient(opts: { session: unknown; user?: unknown; userError?: unknown }) {
	const getUser = vi.fn().mockResolvedValue({
		data: { user: opts.user ?? null },
		error: opts.userError ?? null
	});
	const client = {
		auth: {
			getSession: vi.fn().mockResolvedValue({ data: { session: opts.session } }),
			getUser
		}
	} as unknown as AppSupabaseClient;
	return { client, getUser };
}

describe('safeGetSession', () => {
	it('returns nothing and skips the network call without a session cookie', async () => {
		const { client, getUser } = fakeClient({ session: null });
		expect(await safeGetSession(client)).toEqual({ session: null, user: null });
		expect(getUser).not.toHaveBeenCalled();
	});

	it('rejects a cookie session the Auth server does not confirm', async () => {
		const { client } = fakeClient({
			session: { access_token: 'forged' },
			userError: new Error('bad jwt')
		});
		expect(await safeGetSession(client)).toEqual({ session: null, user: null });
	});

	it('returns the validated user', async () => {
		const session = { access_token: 't' };
		const user = { id: 'u1' };
		const { client } = fakeClient({ session, user });
		expect(await safeGetSession(client)).toEqual({ session, user });
	});
});
