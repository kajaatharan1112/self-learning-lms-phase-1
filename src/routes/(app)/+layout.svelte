<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Icon from '#lib/shared/ui/icons/Icon.svelte';
	import ProfileAvatar from '#lib/features/profile/ui/ProfileAvatar.svelte';
	import { clearPrivateCache } from '#lib/shared/pwa/service-worker-messages.ts';
	import { isTeacher } from '#lib/core/auth/roles.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const links = $derived([
		{ href: resolve('/(app)'), label: 'Dashboard' },
		...(isTeacher(data.profile.role) ? [{ href: resolve('/(app)/teacher'), label: 'Teacher' }] : [])
	]);
</script>

<header class="border-b border-slate-200 bg-white">
	<div class="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
		<a href={resolve('/(app)')} class="flex items-center gap-2 font-semibold text-indigo-700">
			<Icon name="book" size={22} />
			<span>Self-Learning LMS</span>
		</a>
		<nav class="flex gap-4 text-sm" aria-label="Main">
			{#each links as link (link.href)}
				<a
					href={link.href}
					class="text-slate-600 hover:text-slate-900 aria-[current=page]:font-semibold aria-[current=page]:text-slate-900"
					aria-current={page.url.pathname === link.href ? 'page' : undefined}
				>
					{link.label}
				</a>
			{/each}
		</nav>
		<div class="ml-auto flex items-center gap-3">
			<ProfileAvatar name={data.profile.fullName} url={data.profile.avatarUrl} size={32} />
			<form method="POST" action="/auth/sign-out" onsubmit={clearPrivateCache}>
				<button
					type="submit"
					class="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
				>
					<Icon name="logout" size={16} />
					Sign out
				</button>
			</form>
		</div>
	</div>
</header>

<main class="mx-auto max-w-5xl px-4 py-8">
	{@render children()}
</main>
