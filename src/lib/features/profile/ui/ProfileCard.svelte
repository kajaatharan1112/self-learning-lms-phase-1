<script lang="ts">
	import type { Profile } from '../profile.types';
	import ProfileAvatar from './ProfileAvatar.svelte';

	let { profile }: { profile: Profile } = $props();
</script>

<section class="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
	<ProfileAvatar name={profile.fullName} url={profile.avatarUrl} size={56} />
	<div class="min-w-0">
		<h2 class="truncate text-lg font-semibold text-slate-900">{profile.fullName}</h2>
		<p class="truncate text-sm text-slate-600">{profile.email}</p>
		<p class="mt-1">
			<span
				class={[
					'inline-block rounded-full px-2 py-0.5 text-xs font-medium',
					profile.role === 'teacher' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
				]}
			>
				{profile.role === 'teacher' ? 'Teacher' : 'Student'}
			</span>
		</p>
	</div>
</section>
