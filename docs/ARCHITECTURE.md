# Self-Learning LMS — Frontend Architecture

> **Stack:** SvelteKit 3 · Svelte 5 (runes) · TypeScript (strict) · Tailwind CSS 4 · Supabase (`@supabase/ssr`) · Vercel (`@sveltejs/adapter-vercel`, Node 24)
> **Tooling:** Vitest 5 (node + browser mode with `vitest-browser-svelte`) · Playwright · ESLint (flat, type-aware) + Prettier
> **Scale:** ~50 students + teachers, laptop-first, on weak and expensive networks
> **Decisions:** `docs/decisions/2026-12-12-phase1-stack-and-auth.md`, `docs/decisions/2026-12-12-offline-first-low-bandwidth.md` (workspace docs folder)

This app follows the layering of the ONEVO HRMS frontend (`docs/core/ARCHITECTURE.md` in that repo) as
already adapted to Supabase by the printing-works app (`core/supabase`, `core/auth`,
`features/<x>/data`). The ideas are the same; the names follow SvelteKit.

---

## 1. Layers

```
src/
├── env.ts                      SvelteKit 3 env declaration (PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY)
├── hooks.server.ts             per-request Supabase client + central auth guard
├── service-worker/             offline-first cache (own tsconfig: WebWorker lib)
├── routes/                     pages and layouts (SvelteKit file routing)
│   ├── +layout.svelte          root shell: CSS, manifest, OfflineIndicator
│   ├── (auth)/                 guest-only group → AuthLayout
│   │   └── login/              "Sign in with Google" (form action, no client JS needed)
│   ├── (app)/                  protected group → AppLayout (header, nav, sign-out)
│   │   ├── +layout.server.ts   loads the profile via features/profile/data
│   │   ├── +page.svelte        dashboard ("/")
│   │   └── teacher/            teacher-only placeholder (role guard)
│   ├── auth/callback/          OAuth code → cookie session
│   ├── auth/sign-out/          POST → sign out
│   └── offline/                prerendered offline fallback
└── lib/
    ├── core/                   app-wide infrastructure, no UI
    │   ├── config/env.ts       validated Supabase config
    │   ├── supabase/           server client, browser client, Database types
    │   └── auth/               safeGetSession, guards, roles, safe return path
    ├── features/<feature>/     one folder per business domain
    │   ├── data/               the ONLY place Supabase queries live (*.repository.ts)
    │   ├── ui/                 feature components (presentational)
    │   └── <feature>.types.ts  view models used by ui/
    └── shared/                 cross-feature, domain-free
        ├── ui/                 OfflineIndicator, inline SVG icons
        ├── utils/              network status (runes)
        └── pwa/                page ↔ service-worker messages
```

| Layer                                        | Responsibility                               | HRMS equivalent                                                     |
| -------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| `lib/core/`                                  | Supabase clients, session, guards, config    | `core/` (auth, guards, interceptors, config)                        |
| `lib/features/<x>/data/`                     | Supabase queries, row → view-model mapping   | `modules/<x>/data-access/` (`*-api.service.ts`)                     |
| `lib/features/<x>/ui/`                       | Feature components                           | `modules/<x>/ui/`                                                   |
| `lib/features/<x>/*.types.ts`                | View models                                  | `modules/<x>/models/`                                               |
| `lib/shared/`                                | Reusable, domain-free UI and helpers         | `shared/ui`, `shared/utils`                                         |
| `routes/(auth)`, `routes/(app)` layouts      | Page shells                                  | `layouts/` (AuthLayout, DashboardLayout)                            |
| `routes/**/+page.svelte` + `+page.server.ts` | Feature pages (smart): load data, compose ui | `modules/<x>/feature/`                                              |
| `hooks.server.ts` + `core/auth/guards.ts`    | Route protection                             | `auth.guard`, `permission.guard`, `redirect-if-authenticated.guard` |

HRMS keeps a `state/` layer (NgRx Signal Store). Here, server `load` data plus Svelte 5 runes
(`$state` in `*.svelte.ts` modules) cover the login milestone. A feature adds `state/` only
when it needs client state that outlives a page (e.g. the quiz outbox).

## 2. Dependency rules

```
route  →  feature ui  →  feature data  →  core
  │            │                           ▲
  └────────────┴──────→  shared  ──────────┘ (shared may use core config only)
```

1. **Components never call Supabase.** Only `features/<x>/data/*.repository.ts` touches
   `supabase.from(...)` / `supabase.auth.*`. Routes call repositories from server `load`
   functions, actions and endpoints, passing `locals.supabase`.
2. **Repositories take the client as their first argument** (`getProfileById(supabase, id)`).
   Core creates it per request; tests pass a fake. No module-level client singletons on the
   server (they would leak sessions between users).
3. **Repositories return view models** (`Profile`, camelCase), never raw rows, and select only
   the columns they need (no `select('*')`).
4. Lower layers never import upper layers: `core` imports nothing from `features`, `shared` or
   `routes`; `features/<a>` never imports `features/<b>` (go through a route, or move the shared
   piece to `shared/` or `core/`).
5. Imports use the `#lib/...` alias (SvelteKit 3; replaces `$lib`).

## 3. Auth (login milestone)

All auth runs **on the server**. Supabase JS is not in the browser bundle at all.

1. `/login` posts a plain form to the `google` action. The action calls
   `features/auth/data.startGoogleSignIn`, which runs `signInWithOAuth` (PKCE) on the server;
   `@supabase/ssr` stores the code verifier in a cookie. The action 303-redirects to Supabase
   Auth (allow-listed external redirect; SvelteKit 3 blocks others).
2. Google → Supabase → `/auth/callback?code=…&next=…`. The endpoint exchanges the code for a
   cookie session (`exchangeCodeForSession`) and redirects to the safe `next` path.
3. `hooks.server.ts` builds `locals.supabase` per request and `locals.safeGetSession()`, which
   trusts a session only after `auth.getUser()` validates the JWT with the Auth server (cookie
   alone can be forged). No cookie → no network call.
4. The guard in `hooks.server.ts` uses the **route group** of `event.route.id`:
   `/(app)/**` without a user → `303 /login?next=<path>`; `/(auth)/**` with a user → `303 next`.
   Guarding in `handle` (not only in a layout `load`) means no parallel page `load` can run
   for an anonymous visitor.
5. Role guard: `(app)/+layout.server.ts` loads the profile (role comes from `public.profiles`,
   set by the database); `teacher/+page.server.ts` calls `requireRole(profile.role, 'teacher')`
   → 403 for students. RLS in the database is the real boundary; the UI guard is convenience.
6. **Return path** (`core/auth/return-path.ts`, same rules as HRMS `toSafeInternalPath`): only
   root-relative in-app paths; rejects absolute/protocol-relative URLs, backslashes, control
   characters and `/auth/*`, `/login` loops.
7. Sign-out: `POST /auth/sign-out` (SvelteKit CSRF origin check applies), `scope: 'local'`. The
   form also tells the service worker to drop its cache of personal pages.

## 4. Offline-first and bandwidth

| Rule                                                                                  | Where                                                    |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| App shell cached on first visit, versioned per deploy, old caches deleted on activate | `src/service-worker/index.ts` (`shell-<version>`)        |
| Pages the user opened: network-first, cached copy when offline, `/offline` fallback   | same (`pages-<version>`), wiped on sign-out              |
| Never cached: non-GET, cross-origin (Supabase, Google), `/auth/*`                     | same                                                     |
| Installable                                                                           | `static/manifest.webmanifest`, SVG + PNG icons           |
| Offline indicator                                                                     | `shared/ui/OfflineIndicator.svelte` (`navigator.onLine`) |
| Data-saver: no avatar photo when offline / Save-Data / 2G                             | `features/profile/ui/ProfileAvatar.svelte`               |
| No font downloads                                                                     | system font stack in `routes/layout.css`                 |
| Icons                                                                                 | inline SVG paths, `shared/ui/icons/Icon.svelte`          |
| No heavy UI libraries, no Supabase Realtime                                           | convention, enforced by the size budget                  |
| **Budget: initial client JS ≤ 100 KB gzip per route**                                 | `scripts/check-bundle-size.mjs`, `npm run size`, CI      |

The version that names the caches is `VERCEL_GIT_COMMIT_SHA` on Vercel (build timestamp
elsewhere). Personal pages are served with `cache-control: private, no-store` so no shared HTTP
cache keeps them.

Future milestones: quiz sets in IndexedDB and an attempts outbox live in
`features/quiz/{data,state}`; the browser Supabase client (`core/supabase/browser.ts`) is
imported there **lazily** (`await import(...)`) so it never lands in the initial bundle.

## 5. Environment

SvelteKit 3 declares env vars in `src/env.ts` (`defineEnvVars`) and exposes public ones through
`$app/env/public`. Both Supabase values are public (RLS protects data) and static (inlined at
build). Missing values do not break the build; `core/config/env.ts` throws a clear error the
first time Supabase is used.

- Local: `.env.local` in the project root (see `.env.example`).
- Vercel: Project → Settings → Environment Variables.
- CI: placeholders only; CI never talks to Supabase.

## 6. Testing

| Kind                                                                                  | Tool                                                     | Location                  |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------- |
| Unit (guards, return path, session, env, repositories with a fake client)             | Vitest, node                                             | `src/**/*.test.ts`        |
| Component                                                                             | Vitest browser mode + `vitest-browser-svelte` (Chromium) | `src/**/*.svelte.test.ts` |
| E2E smoke (login page, redirects, PKCE start, manifest, service worker, offline page) | Playwright against `vite preview`                        | `e2e/*.e2e.ts`            |

`vitest-browser-svelte` is the SvelteKit-recommended successor of `@testing-library/svelte`
(same queries, runs in a real browser).

## 7. Build, CI and deploy

- `npm run verify` = lint + typecheck + unit tests + build + size budget.
- CI (`.github/workflows/ci.yml`): `npm ci` → lint → `svelte-check` → unit/component tests →
  build → size budget → Playwright smoke.
- Deploy: Vercel (Git integration), runtime `nodejs24.x`.
- **Windows note:** `adapter-vercel` creates symlinks, which Windows blocks without Developer
  Mode. On Windows the local build skips the adapter (`vite preview` still works); Vercel and
  CI build on Linux with the adapter. `FORCE_VERCEL_ADAPTER=1` forces it.

## 8. Adding a feature (checklist)

1. `src/lib/features/<name>/<name>.types.ts`: view models.
2. `data/<name>.repository.ts`: functions `(supabase, …args)`, explicit column lists, map rows
   to view models, throw readable errors. Unit-test with a fake client.
3. `ui/*.svelte`: props in, events out; no Supabase, no `fetch`.
4. Route under `(app)/`: `+page.server.ts` calls the repository with `locals.supabase`;
   `+page.svelte` composes the ui. Role-restricted? `requireRole` in the server `load`.
5. Run `npm run verify`; keep the size budget green (code-split heavy tools with `import()`).
