<script lang="ts">
	import ProfileCard from '#lib/features/profile/ui/ProfileCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Dashboard · Self-Learning LMS</title>
</svelte:head>

<h1 class="mb-6 text-2xl font-semibold">Welcome, {data.profile.fullName.split(' ')[0]}</h1>
<ProfileCard profile={data.profile} />
<p class="mt-6 text-sm text-slate-600">Quizzes arrive in the next milestone.</p>
