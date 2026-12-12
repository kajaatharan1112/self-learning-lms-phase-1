<script lang="ts">
	import Icon from './icons/Icon.svelte';
	import { network } from '#lib/shared/utils/network.svelte.ts';

	$effect(() => network.start());
</script>

{#if !network.online}
	<div
		role="status"
		class="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-900 shadow-inner"
	>
		<Icon name="offline" size={16} />
		<span>You are offline. Saved pages still work; changes will sync when you reconnect.</span>
	</div>
{/if}
