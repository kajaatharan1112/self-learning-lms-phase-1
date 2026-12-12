import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';

// adapter-vercel symlinks one function per route, which Windows refuses without Developer Mode.
// Vercel and CI build on Linux; a local Windows build skips the adapter (`vite preview` still
// works). Set FORCE_VERCEL_ADAPTER=1 to try it anyway.
const useVercelAdapter = process.platform !== 'win32' || !!process.env.FORCE_VERCEL_ADAPTER;

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: useVercelAdapter ? adapter({ runtime: 'nodejs24.x' }) : undefined,
			// Deterministic per deploy: names the service worker cache (old caches are deleted).
			version: { name: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) },
			// Only the offline fallback is prerendered; every other page needs the session.
			prerender: { entries: ['/offline'], crawl: false }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
