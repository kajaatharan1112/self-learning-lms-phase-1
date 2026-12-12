/** Messages the page sends to the service worker. Shared by both sides. */
export const SW_CLEAR_PRIVATE_CACHE = 'clear-private-cache';

export type ServiceWorkerMessage = { type: typeof SW_CLEAR_PRIVATE_CACHE };

/** Ask the service worker to drop cached personal pages (call on sign-out). */
export function clearPrivateCache(): void {
	if (typeof navigator === 'undefined' || !navigator.serviceWorker?.controller) return;
	const message: ServiceWorkerMessage = { type: SW_CLEAR_PRIVATE_CACHE };
	navigator.serviceWorker.controller.postMessage(message);
}
