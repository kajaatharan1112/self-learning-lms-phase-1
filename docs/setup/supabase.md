# Supabase backend

A dedicated Supabase project for the Phase 1 LMS. It is separate from every other Supabase project
of the owner.

| | |
| --- | --- |
| Project name | `self-learning-lms-phase-1` |
| Project ref | `<PROJECT_REF>` |
| URL | `https://<PROJECT_REF>.supabase.co` |
| Region | `ap-south-1` (Mumbai) |
| Plan | Free (pauses after ~7 days idle — see keepalive below) |
| Dashboard | <https://supabase.com/dashboard/project/<PROJECT_REF>> |

Secrets (DB password, anon key, URL) live in `.env.local` at the repo root, which is gitignored.
The frontend reads only the public pair, as in `.env.example`:

```
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
```

The anon key is public by design; the database is protected by row level security (RLS).
Never put the DB password or the `service_role` key into frontend code or `PUBLIC_*` variables.

## Login

Google sign-in only (Supabase Auth). Email/password sign-up is disabled (`config.toml` and the
hosted project). Setup steps: [google-auth.md](google-auth.md).
The teacher is not identified by a password but by an **email allowlist**
(`public.teacher_emails`).

## Schema (migration `0001_profiles_and_teacher_auth.sql`)

### `public.profiles`

| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | = `auth.users.id`, `on delete cascade` |
| `email` | text | lower-cased copy of the Google email |
| `full_name` | text | from Google `full_name` / `name` |
| `avatar_url` | text | from Google `avatar_url` / `picture` |
| `role` | text | `'student'` (default) or `'teacher'` |
| `created_at`, `updated_at` | timestamptz | `updated_at` maintained by trigger |

### `public.teacher_emails`

| column | type | notes |
| --- | --- | --- |
| `email` | text PK | must be lower-case |
| `created_at` | timestamptz | |

### Functions and triggers

- `public.compute_role(user_id)` — the single role rule: `teacher` only when the user has a
  **Google identity** (`auth.identities`) whose Google-verified email is in `teacher_emails`;
  otherwise `student`. It ignores the changeable `auth.users.email`, so an email/password account
  or a changed primary email with the teacher's address never becomes teacher. Not callable by
  API users.
- `on_auth_user_created` (after insert on `auth.users`) → creates the profile from Google
  metadata (name, picture).
- `on_auth_identity_changed` (after insert/update/delete on `auth.identities`) → recomputes the
  role. Supabase writes the identity right after the user row, so this is what sets `teacher`.
- `on_auth_user_updated` (after update of email on `auth.users`) → copies the new email into the
  profile (display only).
- `teacher_emails_sync_role` (after insert/delete on `teacher_emails`) → recomputes roles of users
  with that Google email, so adding or removing a teacher later works without re-login.
- `public.is_teacher()` — `security definer`, `stable`, empty `search_path`; true when the caller's
  profile role is `teacher`. Use it in future RLS policies (quizzes, results, ...).

### Access rules (RLS on every table)

| who | `profiles` | `teacher_emails` |
| --- | --- | --- |
| anon | select allowed, returns no rows | no access |
| student | read own row; update own `full_name`, `avatar_url` only | no rows |
| teacher | read all rows; update own `full_name`, `avatar_url` only | read |
| service_role / SQL editor | everything | everything |

Nobody can change `role` or `email` through the API (column-level grants). Roles change only via
`teacher_emails`.

### Add or remove a teacher

In Dashboard → **SQL Editor**:

```sql
insert into public.teacher_emails (email) values ('someone@gmail.com');   -- add
delete from public.teacher_emails where email = 'someone@gmail.com';      -- remove
```

(For a permanent record, prefer a new migration file.)

## Working with migrations

Install the [Supabase CLI](https://supabase.com/docs/guides/cli) and log in (`supabase login`).

```bash
# once per machine: connect this folder to the hosted project
supabase link --project-ref <PROJECT_REF>     # asks for the DB password from .env.local

# create a new migration
supabase migration new add_quizzes            # edit supabase/migrations/<timestamp>_add_quizzes.sql

# test locally (needs Docker)
supabase start
supabase db reset                             # re-applies all migrations to the local DB
supabase test db                              # runs pgTAP tests in supabase/tests/

# apply to the hosted project
supabase db push --dry-run                    # check what will run
supabase db push
```

Tests live in `supabase/tests/database/*.test.sql` (pgTAP) and run in a rolled-back transaction.

### Auth settings

Site URL and redirect URLs are recorded in `supabase/config.toml` and were applied to the hosted
project once. **Do not run `supabase config push`** against the hosted project unless the
`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` env vars hold
the real values — otherwise it would blank the Google settings entered in the dashboard.
For one-off changes (e.g. adding the Vercel URL), use Dashboard → Authentication → URL
Configuration.

## Keepalive

`.github/workflows/keepalive.yml` reads `profiles` with the anon key every 3 days (HTTP 200 with
`[]` is success), so the free project does not pause. It uses the repo secrets
`SUPABASE_URL` and `SUPABASE_ANON_KEY`. Run it by hand: GitHub → Actions → supabase-keepalive →
Run workflow.
