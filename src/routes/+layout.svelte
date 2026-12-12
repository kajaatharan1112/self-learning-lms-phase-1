<script lang="ts">
	import './layout.css';
	import OfflineIndicator from '#lib/shared/ui/OfflineIndicator.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#4338ca" />
	<link rel="apple-touch-icon" href="/icons/icon-192.png" />
</svelte:head>

<div class="min-h-screen bg-slate-50 font-sans text-slate-900">
	{@render children()}
</div>
<OfflineIndicator />
