import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import OfflineIndicator from './OfflineIndicator.svelte';

function setOnline(value: boolean) {
	vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value);
	window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

describe('OfflineIndicator', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('is hidden while online and appears when the connection drops', async () => {
		const screen = await render(OfflineIndicator);
		await expect.element(screen.getByRole('status')).not.toBeInTheDocument();

		setOnline(false);
		await expect.element(screen.getByText(/You are offline/)).toBeVisible();

		setOnline(true);
		await expect.element(screen.getByRole('status')).not.toBeInTheDocument();
	});
});
