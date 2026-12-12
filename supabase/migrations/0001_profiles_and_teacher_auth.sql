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
-- new auth user -> profile
-- ============================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(new.email, '')));
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    -- teacher only for a verified Google identity: an email/password sign-up with the
    -- teacher's address must never become teacher.
    case
      when new.email_confirmed_at is not null
       and new.raw_app_meta_data ->> 'provider' = 'google'
       and exists (select 1 from public.teacher_emails t where t.email = v_email) then 'teacher'
      else 'student'
    end
  );
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep email and role in step when Supabase updates the auth user (email change,
-- email confirmed, identity linked). Same rule as on insert.
create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(new.email, '')));
begin
  update public.profiles p
  set email = v_email,
      role = case
        when new.email_confirmed_at is not null
         and coalesce(new.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google'
         and exists (select 1 from public.teacher_emails t where t.email = v_email) then 'teacher'
        else 'student'
      end
  where p.id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_auth_user_updated() from public, anon, authenticated;

create trigger on_auth_user_updated
  after update of email, email_confirmed_at, raw_app_meta_data on auth.users
  for each row
  when (old.email is distinct from new.email
        or old.email_confirmed_at is distinct from new.email_confirmed_at
        or old.raw_app_meta_data -> 'providers' is distinct from new.raw_app_meta_data -> 'providers')
  execute function public.handle_auth_user_updated();

-- Keep roles in step when the allowlist changes after a user already signed in.
create or replace function public.sync_teacher_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles p set role = 'teacher'
    from auth.users u
    where u.id = p.id
      and lower(p.email) = new.email
      and u.email_confirmed_at is not null
      and coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google';
    return new;
  else
    update public.profiles set role = 'student' where lower(email) = old.email;
    return old;
  end if;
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
