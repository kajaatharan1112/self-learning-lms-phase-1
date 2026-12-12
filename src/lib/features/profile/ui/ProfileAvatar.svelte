<script lang="ts">
	import { network } from '#lib/shared/utils/network.svelte.ts';

	interface Props {
		name: string;
		url: string | null;
		size?: number;
	}

	let { name, url, size = 48 }: Props = $props();

	const initials = $derived(
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('')
	);
	let failed = $state(false);
	// Data-saver: skip the remote photo on slow/metered connections and offline.
	const showImage = $derived(url !== null && !failed && network.online && !network.saveData);
</script>

<span
	class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 font-semibold text-indigo-800"
	style:width="{size}px"
	style:height="{size}px"
	style:font-size="{Math.round(size * 0.38)}px"
>
	{#if showImage && url}
		<img
			src={url}
			alt=""
			width={size}
			height={size}
			loading="lazy"
			referrerpolicy="no-referrer"
			onerror={() => (failed = true)}
		/>
	{:else}
		<span aria-hidden="true">{initials || '?'}</span>
	{/if}
</span>
