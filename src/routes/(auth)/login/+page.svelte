<script lang="ts">
	import Icon from '#lib/shared/ui/icons/Icon.svelte';
	import { network } from '#lib/shared/utils/network.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);
	const message = $derived(form?.error ?? data.error);
</script>

<svelte:head>
	<title>Sign in · Self-Learning LMS</title>
</svelte:head>

<h1 class="text-2xl font-semibold">Sign in</h1>
<p class="mt-1 text-sm text-slate-600">Use your Google account to continue.</p>

{#if message}
	<p role="alert" class="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{message}</p>
{/if}

<!-- Plain form POST (no client JS needed): the server starts the PKCE flow and redirects to Google. -->
<form method="POST" action="?/google" class="mt-6" onsubmit={() => (submitting = true)}>
	{#if data.next}
		<input type="hidden" name="next" value={data.next} />
	{/if}
	<button
		type="submit"
		disabled={submitting || !network.online}
		class="flex w-full items-center justify-center gap-3 rounded-md border border-slate-300 bg-white px-4 py-2.5 font-medium text-slate-800 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
	>
		<Icon name="google" size={18} />
		{submitting ? 'Redirecting to Google…' : 'Sign in with Google'}
	</button>
</form>

{#if !network.online}
	<p class="mt-3 text-center text-xs text-slate-500">Signing in needs an internet connection.</p>
{/if}
