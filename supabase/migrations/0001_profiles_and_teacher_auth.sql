-- Phase 1, login milestone: profiles + teacher allowlist.
--
-- Everyone signs in with Google (Supabase Auth). A trigger on auth.users creates the
-- profile row; the role is 'teacher' when the email is in public.teacher_emails,
-- otherwise 'student'. Users can edit only their own name/avatar, never their role.

-- ============================================================
-- tables
-- ============================================================

create table public.teacher_emails (
  email      text primary key check (email = lower(btrim(email)) and email <> ''),
  created_at timestamptz not null default now()
);

comment on table public.teacher_emails is
  'Allowlist: a Google account whose email is listed here gets role teacher. Edit via SQL editor / migrations only.';

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  avatar_url text,
  role       text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));

comment on table public.profiles is 'One row per signed-in user, created by trigger on auth.users.';

-- ============================================================
-- helpers
-- ============================================================

-- True when the caller's profile has role 'teacher'. security definer so that
-- policies on public.profiles can call it without recursive RLS evaluation.
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'teacher'
  );
$$;

revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to anon, authenticated, service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================
-- role rule (single source of truth)
-- ============================================================
-- A user is 'teacher' only when they have a Google identity whose Google-verified
-- email is on the allowlist. This uses auth.identities (what Google asserted),
-- not the mutable auth.users.email, so an email/password account or a changed
-- primary email with the teacher's address can never become teacher.
create or replace function public.compute_role(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1
    from auth.identities i
    join public.teacher_emails t on t.email = lower(btrim(i.identity_data ->> 'email'))
    where i.user_id = p_user_id
      and i.provider = 'google'
      and coalesce((i.identity_data ->> 'email_verified')::boolean, false)
  ) then 'teacher' else 'student' end;
$$;

revoke all on function public.compute_role(uuid) from public, anon, authenticated;

-- ============================================================
-- auth.users -> profile
-- ============================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- GoTrue inserts the auth.identities row after auth.users, so the role is
  -- usually 'student' here and is set by on_auth_identity_changed right after.
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    lower(btrim(coalesce(new.email, ''))),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    public.compute_role(new.id)
  );
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Copy a changed email into the profile (display only; the role does not depend on it).
create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = lower(btrim(coalesce(new.email, '')))
  where id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_auth_user_updated() from public, anon, authenticated;

create trigger on_auth_user_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_auth_user_updated();

-- Recompute the role whenever an identity is added, changed or removed.
create or replace function public.handle_auth_identity_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  update public.profiles set role = public.compute_role(v_user) where id = v_user;
  return null;
end;
$$;

revoke all on function public.handle_auth_identity_changed() from public, anon, authenticated;

create trigger on_auth_identity_changed
  after insert or update or delete on auth.identities
  for each row execute function public.handle_auth_identity_changed();

-- Recompute roles when the allowlist changes after users already signed in.
create or replace function public.sync_teacher_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := coalesce(new.email, old.email);
begin
  update public.profiles p
  set role = public.compute_role(p.id)
  where p.id in (
    select i.user_id from auth.identities i
    where i.provider = 'google' and lower(btrim(i.identity_data ->> 'email')) = v_email
  );
  return null;
end;
$$;

revoke all on function public.sync_teacher_role() from public, anon, authenticated;

create trigger teacher_emails_sync_role
  after insert or delete on public.teacher_emails
  for each row execute function public.sync_teacher_role();

-- ============================================================
-- privileges (explicit; do not rely on default grants)
-- ============================================================

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- anon gets SELECT only so the keepalive ping gets HTTP 200; no anon policy exists,
-- so RLS returns an empty array.
grant select on table public.profiles to anon;
-- Column-level: a user may change only their display name and avatar.
-- role, email, id and timestamps are not updatable by API users at all.
grant update (full_name, avatar_url) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

revoke all on table public.teacher_emails from anon, authenticated;
grant select on table public.teacher_emails to authenticated; -- filtered by RLS: teachers only
grant all on table public.teacher_emails to service_role;

-- ============================================================
-- row level security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.teacher_emails enable row level security;

create policy "profiles: read own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles: teacher reads all"
  on public.profiles for select
  to authenticated
  using ((select public.is_teacher()));

create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- No insert/delete policies: rows are created by the auth trigger and removed by
-- the on delete cascade from auth.users.

create policy "teacher_emails: teacher reads"
  on public.teacher_emails for select
  to authenticated
  using ((select public.is_teacher()));
