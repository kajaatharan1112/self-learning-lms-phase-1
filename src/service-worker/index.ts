/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { self } from '$app/service-worker';
import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';
import {
	SW_CLEAR_PRIVATE_CACHE,
	type ServiceWorkerMessage
} from '#lib/shared/pwa/service-worker-messages.ts';

/**
 * Offline-first service worker (see docs/ARCHITECTURE.md §Offline).
 * - SHELL cache: every build asset + static file + prerendered page, versioned per deploy.
 *   Served cache-first, so a repeat visit downloads ~0 KB.
 * - PAGES cache: HTML / __data.json of pages the user opened. Network-first, cache fallback.
 *   Holds personal data, so it is wiped on sign-out and on every new version.
 * Never cached: non-GET, cross-origin (Supabase, Google), and /auth/* requests.
 * PAGES is also wiped when the sign-out POST passes through (works without page JS) and
 * whenever a page request is redirected to /login (session expired or revoked), so a shared
 * laptop never serves the previous student's pages.
 */
const SHELL = `shell-${version}`;
const PAGES = `pages-${version}`;
const OFFLINE_URL = '/offline';

const SHELL_URLS = [...immutable, ...assets, ...prerendered].map((entry) => entry.path);
const SHELL_SET = new Set(SHELL_URLS);

self.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(SHELL);
			await cache.addAll(SHELL_URLS);
			await self.skipWaiting();
		})()
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key !== SHELL && key !== PAGES) await caches.delete(key);
			}
			await self.clients.claim();
		})()
	);
});

self.addEventListener('message', (event) => {
	const data = event.data as ServiceWorkerMessage | undefined;
	if (data?.type === SW_CLEAR_PRIVATE_CACHE) {
		event.waitUntil(caches.delete(PAGES));
	}
});

function isPageRequest(request: Request, url: URL): boolean {
	return request.mode === 'navigate' || url.pathname.endsWith('/__data.json');
}

async function cacheFirst(request: Request): Promise<Response> {
	const cached = await caches.match(request, { cacheName: SHELL });
	return cached ?? fetch(request);
}

async function networkFirstPage(request: Request): Promise<Response> {
	try {
		const response = await fetch(request);
		if (response.redirected && new URL(response.url).pathname === '/login') {
			await caches.delete(PAGES);
		} else if (response.ok && !response.redirected && response.type === 'basic') {
			const cache = await caches.open(PAGES);
			await cache.put(request, response.clone());
		}
		return response;
	} catch {
		const cached = await caches.match(request, { cacheName: PAGES });
		if (cached) return cached;
		if (request.mode === 'navigate') {
			const offline = await caches.match(OFFLINE_URL, { cacheName: SHELL });
			if (offline) return offline;
		}
		return Response.error();
	}
}

async function networkWithCacheFallback(request: Request): Promise<Response> {
	try {
		return await fetch(request);
	} catch {
		return (await caches.match(request)) ?? Response.error();
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);

	if (request.method === 'POST' && url.pathname === '/auth/sign-out') {
		event.waitUntil(caches.delete(PAGES)); // let the request go to the network untouched
		return;
	}
	if (request.method !== 'GET') return;

	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith('/auth/')) return;

	if (SHELL_SET.has(url.pathname)) {
		event.respondWith(cacheFirst(request));
	} else if (isPageRequest(request, url)) {
		event.respondWith(networkFirstPage(request));
	} else {
		event.respondWith(networkWithCacheFallback(request));
	}
});
