import { expect, test } from '@playwright/test';

test.describe('login smoke', () => {
	test('login page shows a single Google sign-in button', async ({ page }) => {
		await page.goto('/login');
		await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
		const buttons = page.getByRole('button');
		await expect(buttons).toHaveCount(1);
		await expect(buttons.first()).toHaveText(/Sign in with Google/);
		await expect(page.locator('form[method="POST"]')).toHaveAttribute('action', '?/google');
	});

	test('the dashboard redirects anonymous visitors to /login', async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveURL(/\/login$/);
	});

	test('a protected deep link keeps a safe return path', async ({ page }) => {
		await page.goto('/teacher');
		await expect(page).toHaveURL(/\/login\?next=%2Fteacher$/);
		await expect(page.locator('input[name="next"]')).toHaveValue('/teacher');
	});

	test('an unsafe next value is dropped', async ({ page }) => {
		await page.goto('/login?next=//evil.example');
		await expect(page.locator('input[name="next"]')).toHaveCount(0);
	});

	test('the callback without a code returns to login with an error', async ({ page }) => {
		await page.goto('/auth/callback');
		await expect(page).toHaveURL(/\/login\?error=auth$/);
		await expect(page.getByRole('alert')).toContainText('did not finish');
	});

	test('the app is installable and ships a service worker', async ({ page, request }) => {
		const manifest = await request.get('/manifest.webmanifest');
		expect(manifest.ok()).toBe(true);
		expect((await manifest.json()) as { name: string }).toMatchObject({
			name: 'Self-Learning LMS'
		});
		await page.goto('/login');
		const scope = await page.evaluate(async () => {
			const reg = await navigator.serviceWorker.ready;
			return reg.scope;
		});
		expect(scope).toBe('http://localhost:4173/');
	});

	test('the offline fallback page is prerendered', async ({ request }) => {
		const res = await request.get('/offline');
		expect(res.ok()).toBe(true);
		expect(await res.text()).toContain('You are offline');
	});
});

test('the Google button starts a PKCE sign-in with the safe return path', async ({
	page,
	context
}) => {
	// The real Google flow needs real credentials: check the server's 303 to Supabase Auth and
	// stop there (the placeholder host does not resolve).
	await page.goto('/login?next=/teacher');
	const [response] = await Promise.all([
		page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/login')),
		page.getByRole('button', { name: /Sign in with Google/ }).click()
	]);
	expect(response.status()).toBe(303);

	const authorize = new URL(response.headers()['location'] ?? '');
	expect(authorize.origin).toBe('https://placeholder.supabase.co');
	expect(authorize.pathname).toBe('/auth/v1/authorize');
	expect(authorize.searchParams.get('provider')).toBe('google');
	expect(authorize.searchParams.get('code_challenge_method')).toMatch(/s256/i);
	const redirectTo = new URL(authorize.searchParams.get('redirect_to') ?? '');
	expect(redirectTo.pathname).toBe('/auth/callback');
	expect(redirectTo.searchParams.get('next')).toBe('/teacher');

	const cookies = await context.cookies('http://localhost:4173');
	expect(cookies.some((c) => c.name.endsWith('-code-verifier'))).toBe(true);
});
