import { describe, expect, it } from 'vitest';
import { parseSupabaseConfig } from './env';

describe('parseSupabaseConfig', () => {
	it('accepts a URL and key', () => {
		expect(parseSupabaseConfig('https://abc.supabase.co', 'anon-key-123')).toEqual({
			url: 'https://abc.supabase.co',
			anonKey: 'anon-key-123'
		});
	});

	it('names every missing variable', () => {
		expect(() => parseSupabaseConfig('', '')).toThrow(
			/PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY/
		);
		expect(() => parseSupabaseConfig('not a url', 'anon-key-123')).toThrow(/PUBLIC_SUPABASE_URL/);
	});
});
