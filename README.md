# Self-Learning LMS — Phase 1

A small self-learning quiz app for university students preparing for exams: take
practice quizzes, see your progress, and let the teacher see per-student results.

**Stack:** SvelteKit (Svelte 5) · TypeScript · Tailwind CSS · Supabase (Postgres, Auth with Google sign-in, RLS) · Vercel

**Status:** Phase 1 — Google sign-in first, then quizzes and results. Laptop-first (basic responsive only).

## Repository layout (planned)
- `src/` — SvelteKit app (core / features / shared layers)
- `supabase/` — migrations, config, seed
- `docs/` — setup guides and architecture notes
