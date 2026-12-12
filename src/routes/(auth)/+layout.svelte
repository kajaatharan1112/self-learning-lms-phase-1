<script lang="ts">
	import Icon from '#lib/shared/ui/icons/Icon.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<main class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
		<div class="mb-6 flex items-center gap-2 text-indigo-700">
			<Icon name="book" size={28} />
			<span class="text-lg font-semibold">Self-Learning LMS</span>
		</div>
		{@render children()}
	</div>
</main>
