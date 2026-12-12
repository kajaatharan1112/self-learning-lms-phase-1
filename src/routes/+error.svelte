<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<main class="mx-auto max-w-md px-6 py-24 text-center">
	<p class="text-5xl font-bold text-indigo-700">{page.status}</p>
	<h1 class="mt-4 text-xl font-semibold">{page.error?.message ?? 'Something went wrong'}</h1>
	<a href={resolve('/(app)')} class="mt-6 inline-block text-indigo-700 underline">
		Back to the dashboard
	</a>
</main>
