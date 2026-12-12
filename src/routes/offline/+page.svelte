<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/shared/ui/icons/Icon.svelte';
</script>

<svelte:head>
	<title>Offline · Self-Learning LMS</title>
</svelte:head>

<main class="mx-auto max-w-md px-6 py-24 text-center">
	<Icon name="offline" size={40} class="mx-auto text-slate-400" />
	<h1 class="mt-4 text-xl font-semibold">You are offline</h1>
	<p class="mt-2 text-slate-600">
		This page has not been saved on this device yet. Pages you opened before still work offline.
	</p>
	<a href={resolve('/(app)')} class="mt-6 inline-block text-indigo-700 underline">
		Try the dashboard
	</a>
</main>
