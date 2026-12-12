-- pgTAP tests for 0001_profiles_and_teacher_auth.
-- Run locally:   supabase test db
-- Everything runs in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

-- ------------------------------------------------------------
-- fixtures (as postgres): an allowlisted teacher + two students
-- ------------------------------------------------------------
insert into public.teacher_emails (email) values ('teacher.test@example.com');

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'Teacher.Test@Example.com',
   '{"full_name":"Test Teacher","avatar_url":"https://example.com/t.png"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'student.one@example.com',
   '{"name":"Student One","picture":"https://example.com/s1.png"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'student.two@example.com',
   '{"full_name":"Student Two"}', 'authenticated', 'authenticated');

-- ------------------------------------------------------------
-- trigger: profile created from Google metadata, role from allowlist
-- ------------------------------------------------------------
select is((select role from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'teacher', 'allowlisted email (case-insensitive) gets role teacher');
select is((select email from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'teacher.test@example.com', 'email is stored lower-cased');
select is((select role from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'student', 'other emails get role student');
select is((select full_name from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'Student One', 'full_name falls back to metadata "name"');
select is((select avatar_url from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'https://example.com/s1.png', 'avatar_url falls back to metadata "picture"');

-- allowlist sync after sign-in
insert into public.teacher_emails (email) values ('student.two@example.com');
select is((select role from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'teacher', 'adding an email to the allowlist promotes an existing profile');
delete from public.teacher_emails where email = 'student.two@example.com';
select is((select role from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'student', 'removing an email from the allowlist demotes the profile');

-- ------------------------------------------------------------
-- as a student
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.profiles), 1, 'student sees only own profile');
select is(public.is_teacher(), false, 'is_teacher() is false for a student');
select is((select count(*)::int from public.teacher_emails), 0, 'student cannot read teacher_emails');

select lives_ok(
  $$update public.profiles set full_name = 'Renamed' where id = '22222222-2222-2222-2222-222222222222'$$,
  'student can update own full_name');
select throws_ok(
  $$update public.profiles set role = 'teacher' where id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'student cannot change own role');

update public.profiles set full_name = 'Hacked' where id = '33333333-3333-3333-3333-333333333333';
reset role;
select is((select full_name from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'Student Two', 'student cannot update another profile');

-- ------------------------------------------------------------
-- as the teacher
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(public.is_teacher(), true, 'is_teacher() is true for the teacher');
select is((select count(*)::int from public.profiles), 3, 'teacher sees all profiles');
select is((select count(*)::int from public.teacher_emails), 1, 'teacher can read teacher_emails');
select throws_ok(
  $$insert into public.teacher_emails (email) values ('x@example.com')$$,
  '42501', null, 'teacher cannot write teacher_emails through the API');

-- ------------------------------------------------------------
-- as anon
-- ------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.profiles), 0, 'anon reads an empty profiles list');

select throws_ok('select * from public.teacher_emails', '42501', null, 'anon cannot read teacher_emails');

select * from finish();
rollback;
