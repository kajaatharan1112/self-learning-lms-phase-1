import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ProfileCard from './ProfileCard.svelte';

const profile = {
	id: 'u1',
	email: 'kavi@uni.lk',
	fullName: 'Kavi Raj',
	avatarUrl: null,
	role: 'teacher' as const
};

describe('ProfileCard', () => {
	it('shows name, email, role and initials', async () => {
		const screen = await render(ProfileCard, { profile });
		await expect.element(screen.getByRole('heading', { name: 'Kavi Raj' })).toBeVisible();
		await expect.element(screen.getByText('kavi@uni.lk')).toBeVisible();
		await expect.element(screen.getByText('Teacher')).toBeVisible();
		await expect.element(screen.getByText('KR')).toBeVisible();
	});
});
