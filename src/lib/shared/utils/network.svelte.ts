/**
 * Reactive network status (Svelte 5 runes). One shared instance per page.
 * `navigator.onLine === false` is reliable; `true` only means "a network exists", so
 * features must still handle failed requests.
 */
class NetworkStatus {
	online = $state(true);
	/** User asked the browser to save data, or the connection is 2G/slow. */
	saveData = $state(false);
	#started = false;

	start(): () => void {
		if (this.#started || typeof window === 'undefined') return () => {};
		this.#started = true;
		const update = () => {
			this.online = navigator.onLine;
			const conn = (
				navigator as Navigator & {
					connection?: { saveData?: boolean; effectiveType?: string };
				}
			).connection;
			this.saveData =
				conn?.saveData === true ||
				conn?.effectiveType === '2g' ||
				conn?.effectiveType === 'slow-2g';
		};
		update();
		window.addEventListener('online', update);
		window.addEventListener('offline', update);
		return () => {
			this.#started = false;
			window.removeEventListener('online', update);
			window.removeEventListener('offline', update);
		};
	}
}

export const network = new NetworkStatus();
