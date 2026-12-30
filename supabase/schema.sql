-- Coding for Green Life — Phase 1 schema
-- Run this in the Supabase SQL editor for your project.

create table if not exists students (
  id uuid primary key,
  student_code text not null,
  name text not null,
  class_name text not null,
  avatar text not null,
  xp integer not null default 0,
  level integer not null default 1,
  green_energy integer not null default 0,
  badges jsonb not null default '[]',
  missions jsonb not null default '{}',
  pre_test jsonb,
  post_test jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe to re-run: adds the pre/post-test columns to a students table that
-- already existed before this phase.
alter table students add column if not exists pre_test jsonb;
alter table students add column if not exists post_test jsonb;

create table if not exists mission_attempts (
  id bigint generated always as identity primary key,
  student_id uuid not null references students(id) on delete cascade,
  mission_id text not null,
  attempt_number integer not null,
  score integer not null,
  max_score integer not null,
  correct_count integer not null,
  wrong_count integer not null,
  error_types text[] not null default '{}',
  time_seconds integer not null,
  completed_at timestamptz not null default now()
);

create table if not exists reflections (
  id bigint generated always as identity primary key,
  student_id uuid not null references students(id) on delete cascade,
  mission_id text not null,
  learned text,
  problem text,
  solution text,
  mistake text,
  improve text,
  real_life_use text,
  created_at timestamptz not null default now()
);

create index if not exists idx_attempts_student on mission_attempts(student_id);
create index if not exists idx_attempts_mission on mission_attempts(mission_id);
create index if not exists idx_reflections_student on reflections(student_id);

-- Row Level Security: the real policies are in the "Secure access" section at the end.
-- (The old "allow all" policies are dropped here and never re-created.)
alter table students enable row level security;
alter table mission_attempts enable row level security;
alter table reflections enable row level security;

drop policy if exists "allow all students" on students;
drop policy if exists "allow all attempts" on mission_attempts;
drop policy if exists "allow all reflections" on reflections;

-- ============================================================
-- Phase: Creator Studio, Peer Feedback, Rubric
-- Safe to re-run: uses "if not exists" throughout.
-- ============================================================

create table if not exists projects (
  id uuid primary key,
  student_id uuid not null references students(id) on delete cascade,
  project_type text not null, -- game | animation | interactive_story | green_campaign | digital_solution
  title text not null,
  problem text,
  goal text,
  algorithm text,
  flowchart text,
  code_notes text,
  test_notes text,
  debug_notes text,
  improve_notes text,
  reflection text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists peer_feedback (
  id bigint generated always as identity primary key,
  project_id uuid not null references projects(id) on delete cascade,
  reviewer_student_id uuid not null references students(id) on delete cascade,
  clarity_score int not null check (clarity_score between 1 and 5),
  fun_score int not null check (fun_score between 1 and 5),
  correctness_score int not null check (correctness_score between 1 and 5),
  creativity_score int not null check (creativity_score between 1 and 5),
  problem_solving_score int not null check (problem_solving_score between 1 and 5),
  env_benefit_score int not null check (env_benefit_score between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists rubric_scores (
  id bigint generated always as identity primary key,
  student_id uuid not null references students(id) on delete cascade,
  criterion text not null, -- computational_thinking | algorithm | coding | debugging | creativity | problem_solving | responsibility | environmental_awareness
  level int not null check (level between 1 and 4),
  note text,
  scored_by text,
  updated_at timestamptz not null default now(),
  unique (student_id, criterion)
);

create index if not exists idx_projects_student on projects(student_id);
create index if not exists idx_peer_feedback_project on peer_feedback(project_id);
create index if not exists idx_rubric_student on rubric_scores(student_id);

alter table projects enable row level security;
alter table peer_feedback enable row level security;
alter table rubric_scores enable row level security;

drop policy if exists "allow all projects" on projects;
drop policy if exists "allow all peer_feedback" on peer_feedback;
drop policy if exists "allow all rubric_scores" on rubric_scores;

-- ============================================================
-- Phase: Satisfaction Survey
-- Safe to re-run.
-- ============================================================

create table if not exists satisfaction_survey (
  id bigint generated always as identity primary key,
  student_id uuid not null references students(id) on delete cascade,
  fun_score int not null check (fun_score between 1 and 5),
  understanding_score int not null check (understanding_score between 1 and 5),
  self_motivation_score int not null check (self_motivation_score between 1 and 5),
  real_life_score int not null check (real_life_score between 1 and 5),
  overall_score int not null check (overall_score between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (student_id)
);

create index if not exists idx_satisfaction_student on satisfaction_survey(student_id);

alter table satisfaction_survey enable row level security;

drop policy if exists "allow all satisfaction_survey" on satisfaction_survey;

-- ============================================================
-- Phase: Green Habits (discipline + environmental responsibility)
-- Check-ins, Green Pledge and real-life eco actions per student.
-- Safe to re-run. The app keeps working without this column — it just
-- won't show habits in the Teacher Dashboard until you run it.
-- ============================================================

alter table students add column if not exists green_habits jsonb;

-- ============================================================
-- Phase: Online accounts (student number + teacher-assigned password)
-- and full cross-device progress. Safe to re-run.
-- ============================================================

-- Progress that previously lived only in the browser
alter table students add column if not exists coding_lab jsonb;
alter table students add column if not exists drafts jsonb;
alter table students add column if not exists arcade jsonb;

create extension if not exists pgcrypto with schema extensions;

-- Passwords are bcrypt-hashed and this table has RLS with NO policies, so the
-- browser (anon key) can never read it. All access goes through the
-- SECURITY DEFINER functions below.
create table if not exists student_accounts (
  student_no text primary key,
  student_id uuid not null unique references students(id) on delete cascade,
  password_hash text not null,
  failed_count int not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table student_accounts enable row level security;
revoke all on student_accounts from anon, authenticated;

create table if not exists teacher_settings (
  id int primary key default 1 check (id = 1),
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
alter table teacher_settings enable row level security;
revoke all on teacher_settings from anon, authenticated;

-- ---------- internal helper ----------
create or replace function cgl_check_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select pin_hash into h from teacher_settings where id = 1;
  if h is null then raise exception 'TEACHER_PIN_NOT_SET'; end if;
  if p_pin is null or crypt(p_pin, h) <> h then
    perform pg_sleep(0.5);
    raise exception 'TEACHER_PIN_INVALID';
  end if;
end $$;
revoke execute on function cgl_check_pin(text) from public, anon, authenticated;

-- ---------- teacher PIN ----------
create or replace function teacher_pin_status() returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from teacher_settings where id = 1);
$$;

create or replace function teacher_set_pin(p_old_pin text, p_new_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_new_pin is null or length(p_new_pin) < 4 then raise exception 'PIN_TOO_SHORT'; end if;
  if exists (select 1 from teacher_settings where id = 1) then
    perform cgl_check_pin(p_old_pin);
    update teacher_settings set pin_hash = crypt(p_new_pin, gen_salt('bf')), updated_at = now() where id = 1;
  else
    insert into teacher_settings (id, pin_hash) values (1, crypt(p_new_pin, gen_salt('bf')));
  end if;
end $$;

-- ---------- teacher: bulk create / update accounts ----------
-- p_rows: [{ "student_no": "12345", "name": "...", "class_name": "ม.2/3", "password": "..." }]
-- An existing student (same name, no account yet) is LINKED so their old
-- progress is kept; otherwise a new student row is created.
create or replace function teacher_upsert_accounts(p_pin text, p_rows jsonb)
returns table (out_student_no text, out_name text, out_class_name text, out_status text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  r record;
  v_no text; v_name text; v_class text; v_id uuid; v_status text;
begin
  perform cgl_check_pin(p_pin);
  for r in select * from jsonb_to_recordset(p_rows) as x(student_no text, name text, class_name text, password text) loop
    v_id := null;
    v_no := trim(r.student_no);
    v_name := regexp_replace(trim(coalesce(r.name, '')), '\s+', ' ', 'g');
    v_class := trim(coalesce(r.class_name, ''));
    out_student_no := v_no; out_name := v_name; out_class_name := v_class;

    if v_no is null or v_no = '' or v_name = '' then
      out_status := 'error_missing_fields'; return next; continue;
    end if;

    select a.student_id into v_id from student_accounts a where a.student_no = v_no;
    if v_id is not null then
      update students s set name = v_name, class_name = coalesce(nullif(v_class, ''), s.class_name), updated_at = now() where s.id = v_id;
      if r.password is not null and length(r.password) >= 4 then
        update student_accounts a set password_hash = crypt(r.password, gen_salt('bf')), failed_count = 0, locked_until = null, updated_at = now()
        where a.student_no = v_no;
      end if;
      v_status := 'updated';
    else
      if r.password is null or length(r.password) < 4 then
        out_status := 'error_password'; return next; continue;
      end if;
      select s.id into v_id from students s
        where regexp_replace(trim(s.name), '\s+', ' ', 'g') = v_name
          and not exists (select 1 from student_accounts a where a.student_id = s.id)
        order by s.updated_at desc limit 1;
      if v_id is not null then
        update students s set class_name = coalesce(nullif(v_class, ''), s.class_name), updated_at = now() where s.id = v_id;
        v_status := 'linked';
      else
        v_id := gen_random_uuid();
        insert into students (id, student_code, name, class_name, avatar)
        values (v_id, v_no, v_name, coalesce(nullif(v_class, ''), '-'), 'fern');
        v_status := 'created';
      end if;
      insert into student_accounts (student_no, student_id, password_hash) values (v_no, v_id, crypt(r.password, gen_salt('bf')));
    end if;
    out_status := v_status; return next;
  end loop;
end $$;

create or replace function teacher_list_accounts(p_pin text)
returns table (student_no text, student_id uuid, name text, class_name text, last_login_at timestamptz, locked boolean, created_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  return query
    select a.student_no, a.student_id, s.name, s.class_name, a.last_login_at,
           (a.locked_until is not null and a.locked_until > now()), a.created_at
    from student_accounts a join students s on s.id = a.student_id
    order by s.class_name, a.student_no;
end $$;

create or replace function teacher_reset_password(p_pin text, p_student_no text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  if p_password is null or length(p_password) < 4 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  update student_accounts set password_hash = crypt(p_password, gen_salt('bf')), failed_count = 0, locked_until = null, updated_at = now()
  where student_no = trim(p_student_no);
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
end $$;

-- Removes only the login; the student's progress stays in `students`.
create or replace function teacher_delete_account(p_pin text, p_student_no text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  delete from student_accounts where student_no = trim(p_student_no);
end $$;

-- ---------- student login ----------
-- Returns { status: 'ok', student_no, student: {...} } | { status: 'invalid' } | { status: 'locked', until }
-- 5 wrong passwords in a row -> locked for 5 minutes (a teacher reset unlocks it).
create or replace function student_login(p_student_no text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a student_accounts%rowtype;
begin
  select * into a from student_accounts where student_no = trim(p_student_no);
  if not found then
    perform pg_sleep(0.4);
    return jsonb_build_object('status', 'invalid');
  end if;
  if a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', a.locked_until);
  end if;
  if crypt(coalesce(p_password, ''), a.password_hash) <> a.password_hash then
    update student_accounts set
      failed_count = failed_count + 1,
      locked_until = case when failed_count + 1 >= 5 then now() + interval '5 minutes' else null end
    where student_no = a.student_no;
    perform pg_sleep(0.4);
    return jsonb_build_object('status', 'invalid');
  end if;
  update student_accounts set failed_count = 0, locked_until = null, last_login_at = now() where student_no = a.student_no;
  return jsonb_build_object(
    'status', 'ok',
    'student_no', a.student_no,
    'student', (select to_jsonb(s) from students s where s.id = a.student_id)
  );
end $$;

grant execute on function teacher_pin_status() to anon, authenticated;
grant execute on function teacher_set_pin(text, text) to anon, authenticated;
grant execute on function teacher_upsert_accounts(text, jsonb) to anon, authenticated;
grant execute on function teacher_list_accounts(text) to anon, authenticated;
grant execute on function teacher_reset_password(text, text, text) to anon, authenticated;
grant execute on function teacher_delete_account(text, text) to anon, authenticated;
grant execute on function student_login(text, text) to anon, authenticated;

-- ============================================================
-- Phase: Academic terms (ภาคเรียน/ปีการศึกษา). Safe to re-run.
-- Every student row belongs to one term. Students can only log in to the
-- CURRENT term; earlier terms stay as read-only history for the teacher.
-- The same เลขประจำตัว can have a separate account (and fresh progress) in
-- each term.
-- ============================================================

create table if not exists academic_terms (
  term text primary key check (term ~ '^[1-3]/25[0-9]{2}$'),
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists academic_terms_one_current on academic_terms (is_current) where is_current;
alter table academic_terms enable row level security;
drop policy if exists "read academic_terms" on academic_terms;
create policy "read academic_terms" on academic_terms for select using (true);

-- Seed: data collected so far = 2/2568, new classes = 2/2569 (current).
insert into academic_terms (term) values ('2/2568') on conflict do nothing;
insert into academic_terms (term) values ('2/2569') on conflict do nothing;
update academic_terms set is_current = true
  where term = '2/2569' and not exists (select 1 from academic_terms where is_current);

create or replace function cgl_current_term() returns text
language sql stable security definer set search_path = public as $$
  select term from academic_terms where is_current limit 1;
$$;

alter table students add column if not exists term text references academic_terms(term) on update cascade;
-- Existing rows: everything created before this term started belongs to 2/2568.
update students set term = case when created_at < '2026-11-01' then '2/2568' else coalesce(cgl_current_term(), '2/2569') end
  where term is null;
create index if not exists idx_students_term on students(term);

-- New student rows (from the app or from teacher_upsert_accounts) default to the current term.
create or replace function cgl_students_default_term() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.term is null then new.term := cgl_current_term(); end if;
  return new;
end $$;
drop trigger if exists trg_students_default_term on students;
create trigger trg_students_default_term before insert on students
  for each row execute function cgl_students_default_term();

-- Accounts are per term: primary key (term, student_no)
alter table student_accounts add column if not exists term text;
update student_accounts a set term = s.term from students s where s.id = a.student_id and a.term is null;
alter table student_accounts alter column term set not null;
alter table student_accounts drop constraint if exists student_accounts_pkey;
alter table student_accounts add constraint student_accounts_pkey primary key (term, student_no);

-- ---------- teacher: terms ----------
create or replace function teacher_list_terms(p_pin text)
returns table (term text, is_current boolean, students int, accounts int)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  return query
    select t.term, t.is_current,
      (select count(*)::int from students s where s.term = t.term),
      (select count(*)::int from student_accounts a where a.term = t.term)
    from academic_terms t
    order by split_part(t.term, '/', 2) desc, split_part(t.term, '/', 1) desc;
end $$;

create or replace function teacher_set_current_term(p_pin text, p_term text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  if p_term is null or p_term !~ '^[1-3]/25[0-9]{2}$' then raise exception 'TERM_INVALID'; end if;
  insert into academic_terms (term) values (p_term) on conflict do nothing;
  update academic_terms set is_current = false where is_current and term <> p_term;
  update academic_terms set is_current = true where term = p_term;
end $$;

-- ---------- accounts, now term-aware (replaces earlier versions) ----------
drop function if exists teacher_upsert_accounts(text, jsonb);
create function teacher_upsert_accounts(p_pin text, p_rows jsonb)
returns table (out_student_no text, out_name text, out_class_name text, out_status text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  r record;
  v_term text; v_no text; v_name text; v_class text; v_id uuid; v_status text;
begin
  perform cgl_check_pin(p_pin);
  v_term := cgl_current_term();
  if v_term is null then raise exception 'TERM_NOT_SET'; end if;
  for r in select * from jsonb_to_recordset(p_rows) as x(student_no text, name text, class_name text, password text) loop
    v_id := null;
    v_no := trim(r.student_no);
    v_name := regexp_replace(trim(coalesce(r.name, '')), '\s+', ' ', 'g');
    v_class := trim(coalesce(r.class_name, ''));
    out_student_no := v_no; out_name := v_name; out_class_name := v_class;

    if v_no is null or v_no = '' or v_name = '' then
      out_status := 'error_missing_fields'; return next; continue;
    end if;

    select a.student_id into v_id from student_accounts a where a.term = v_term and a.student_no = v_no;
    if v_id is not null then
      update students s set name = v_name, class_name = coalesce(nullif(v_class, ''), s.class_name), updated_at = now() where s.id = v_id;
      if r.password is not null and length(r.password) >= 4 then
        update student_accounts a set password_hash = crypt(r.password, gen_salt('bf')), failed_count = 0, locked_until = null, updated_at = now()
        where a.term = v_term and a.student_no = v_no;
      end if;
      v_status := 'updated';
    else
      if r.password is null or length(r.password) < 4 then
        out_status := 'error_password'; return next; continue;
      end if;
      -- only link to an existing student of THIS term (never pull in last year's progress)
      select s.id into v_id from students s
        where s.term = v_term
          and regexp_replace(trim(s.name), '\s+', ' ', 'g') = v_name
          and not exists (select 1 from student_accounts a where a.student_id = s.id)
        order by s.updated_at desc limit 1;
      if v_id is not null then
        update students s set class_name = coalesce(nullif(v_class, ''), s.class_name), updated_at = now() where s.id = v_id;
        v_status := 'linked';
      else
        v_id := gen_random_uuid();
        insert into students (id, student_code, name, class_name, avatar, term)
        values (v_id, v_no, v_name, coalesce(nullif(v_class, ''), '-'), 'fern', v_term);
        v_status := 'created';
      end if;
      insert into student_accounts (term, student_no, student_id, password_hash) values (v_term, v_no, v_id, crypt(r.password, gen_salt('bf')));
    end if;
    out_status := v_status; return next;
  end loop;
end $$;

drop function if exists teacher_list_accounts(text);
drop function if exists teacher_list_accounts(text, text);
create function teacher_list_accounts(p_pin text, p_term text default null)
returns table (term text, student_no text, student_id uuid, name text, class_name text, last_login_at timestamptz, locked boolean, created_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  return query
    select a.term, a.student_no, a.student_id, s.name, s.class_name, a.last_login_at,
           (a.locked_until is not null and a.locked_until > now()), a.created_at
    from student_accounts a join students s on s.id = a.student_id
    where a.term = coalesce(p_term, cgl_current_term())
    order by s.class_name, a.student_no;
end $$;

create or replace function teacher_reset_password(p_pin text, p_student_no text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  if p_password is null or length(p_password) < 4 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  update student_accounts set password_hash = crypt(p_password, gen_salt('bf')), failed_count = 0, locked_until = null, updated_at = now()
  where term = cgl_current_term() and student_no = trim(p_student_no);
  if not found then raise exception 'ACCOUNT_NOT_FOUND'; end if;
end $$;

create or replace function teacher_delete_account(p_pin text, p_student_no text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  delete from student_accounts where term = cgl_current_term() and student_no = trim(p_student_no);
end $$;

-- ---------- student login: current term only ----------
create or replace function student_login(p_student_no text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a student_accounts%rowtype; v_term text; v_old text;
begin
  v_term := cgl_current_term();
  select * into a from student_accounts where term = v_term and student_no = trim(p_student_no);
  if not found then
    select term into v_old from student_accounts where student_no = trim(p_student_no)
      order by split_part(term, '/', 2) desc, split_part(term, '/', 1) desc limit 1;
    perform pg_sleep(0.4);
    if v_old is not null then return jsonb_build_object('status', 'archived', 'term', v_old, 'current', v_term); end if;
    return jsonb_build_object('status', 'invalid');
  end if;
  if a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', a.locked_until);
  end if;
  if crypt(coalesce(p_password, ''), a.password_hash) <> a.password_hash then
    update student_accounts set
      failed_count = failed_count + 1,
      locked_until = case when failed_count + 1 >= 5 then now() + interval '5 minutes' else null end
    where term = a.term and student_no = a.student_no;
    perform pg_sleep(0.4);
    return jsonb_build_object('status', 'invalid');
  end if;
  update student_accounts set failed_count = 0, locked_until = null, last_login_at = now()
    where term = a.term and student_no = a.student_no;
  return jsonb_build_object(
    'status', 'ok',
    'student_no', a.student_no,
    'term', a.term,
    'student', (select to_jsonb(s) from students s where s.id = a.student_id)
  );
end $$;

grant execute on function teacher_list_terms(text) to anon, authenticated;
grant execute on function teacher_set_current_term(text, text) to anon, authenticated;
grant execute on function teacher_upsert_accounts(text, jsonb) to anon, authenticated;
grant execute on function teacher_list_accounts(text, text) to anon, authenticated;
grant execute on function student_login(text, text) to anon, authenticated;

-- ============================================================
-- Phase: Secure access (sessions + real row-level security). Safe to re-run.
--
-- Before this phase every table allowed "all" to the public anon key, so
-- anyone who opened the website could read or change every student's data.
-- Now:
--   * student_login / teacher_login hand out a random session token
--     (only its SHA-256 hash is stored here);
--   * the app sends it on every request as the x-cgl-student or
--     x-cgl-teacher header;
--   * the policies below let a student see/change only their own rows and
--     let the teacher (with a valid PIN session) see everything.
-- ============================================================

create table if not exists cgl_sessions (
  token_hash text primary key,
  kind text not null check (kind in ('student', 'teacher')),
  student_id uuid references students(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_cgl_sessions_student on cgl_sessions(student_id);
alter table cgl_sessions enable row level security;
revoke all on cgl_sessions from anon, authenticated;

alter table teacher_settings add column if not exists failed_count int not null default 0;
alter table teacher_settings add column if not exists locked_until timestamptz;

-- ---------- session helpers ----------
create or replace function cgl_token_hash(p_token text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create or replace function cgl_header(p_name text) returns text
language sql stable as $$
  select nullif(current_setting('request.headers', true), '')::json ->> p_name;
$$;

create or replace function cgl_new_session(p_kind text, p_student uuid, p_ttl interval) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare t text;
begin
  t := encode(extensions.gen_random_bytes(32), 'hex');
  delete from cgl_sessions where expires_at < now();
  insert into cgl_sessions (token_hash, kind, student_id, expires_at)
    values (cgl_token_hash(t), p_kind, p_student, now() + p_ttl);
  return t;
end $$;
revoke execute on function cgl_new_session(text, uuid, interval) from public, anon, authenticated;

-- The student this request belongs to (null = not logged in as a student)
create or replace function cgl_me() returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select s.student_id from cgl_sessions s
  where s.kind = 'student' and s.expires_at > now()
    and s.token_hash = cgl_token_hash(cgl_header('x-cgl-student'));
$$;

-- Does this request carry a valid teacher session?
create or replace function cgl_is_teacher() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from cgl_sessions s
    where s.kind = 'teacher' and s.expires_at > now()
      and s.token_hash = cgl_token_hash(cgl_header('x-cgl-teacher'))
  );
$$;

create or replace function cgl_whoami() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('student_id', cgl_me(), 'teacher', cgl_is_teacher());
$$;

create or replace function cgl_logout(p_kind text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  delete from cgl_sessions
  where kind = p_kind
    and token_hash = cgl_token_hash(cgl_header(case when p_kind = 'teacher' then 'x-cgl-teacher' else 'x-cgl-student' end));
$$;

-- ---------- teacher login (PIN -> 12-hour session) ----------
-- 5 wrong PINs in a row -> locked for 5 minutes. Returns
-- { status: 'ok', token } | { status: 'invalid' } | { status: 'locked', until } | { status: 'not_set' }
create or replace function teacher_login(p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare t teacher_settings%rowtype;
begin
  select * into t from teacher_settings where id = 1;
  if not found then return jsonb_build_object('status', 'not_set'); end if;
  if t.locked_until is not null and t.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', t.locked_until);
  end if;
  if p_pin is null or crypt(p_pin, t.pin_hash) <> t.pin_hash then
    update teacher_settings set
      failed_count = failed_count + 1,
      locked_until = case when failed_count + 1 >= 5 then now() + interval '5 minutes' else null end
    where id = 1;
    perform pg_sleep(0.5);
    return jsonb_build_object('status', 'invalid');
  end if;
  update teacher_settings set failed_count = 0, locked_until = null where id = 1;
  return jsonb_build_object('status', 'ok', 'token', cgl_new_session('teacher', null, interval '12 hours'));
end $$;

-- Every teacher_* function calls this. The PIN itself is now checked only in
-- teacher_login (which counts wrong tries); here we require its session, so
-- these functions can no longer be used to guess the PIN.
create or replace function cgl_check_pin(p_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from teacher_settings where id = 1) then raise exception 'TEACHER_PIN_NOT_SET'; end if;
  if not cgl_is_teacher() then raise exception 'TEACHER_SESSION_EXPIRED'; end if;
end $$;
revoke execute on function cgl_check_pin(text) from public, anon, authenticated;

create or replace function teacher_set_pin(p_old_pin text, p_new_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  if p_new_pin is null or length(p_new_pin) < 6 then raise exception 'PIN_TOO_SHORT'; end if;
  select pin_hash into h from teacher_settings where id = 1;
  if h is not null then
    if not cgl_is_teacher() then raise exception 'TEACHER_SESSION_EXPIRED'; end if;
    if p_old_pin is null or crypt(p_old_pin, h) <> h then raise exception 'TEACHER_PIN_INVALID'; end if;
    update teacher_settings set pin_hash = crypt(p_new_pin, gen_salt('bf')), failed_count = 0, locked_until = null, updated_at = now() where id = 1;
    -- sign out the teacher pages on every other device
    delete from cgl_sessions where kind = 'teacher' and token_hash <> cgl_token_hash(cgl_header('x-cgl-teacher'));
  else
    insert into teacher_settings (id, pin_hash) values (1, crypt(p_new_pin, gen_salt('bf')));
  end if;
end $$;

-- the old PIN check had no wrong-try limit
drop function if exists teacher_verify_pin(text);

-- ---------- student login: now also returns a session token ----------
create or replace function student_login(p_student_no text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a student_accounts%rowtype; v_term text; v_old text;
begin
  v_term := cgl_current_term();
  select * into a from student_accounts where term = v_term and student_no = trim(p_student_no);
  if not found then
    select term into v_old from student_accounts where student_no = trim(p_student_no)
      order by split_part(term, '/', 2) desc, split_part(term, '/', 1) desc limit 1;
    perform pg_sleep(0.4);
    if v_old is not null then return jsonb_build_object('status', 'archived', 'term', v_old, 'current', v_term); end if;
    return jsonb_build_object('status', 'invalid');
  end if;
  if a.locked_until is not null and a.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'until', a.locked_until);
  end if;
  if crypt(coalesce(p_password, ''), a.password_hash) <> a.password_hash then
    update student_accounts set
      failed_count = failed_count + 1,
      locked_until = case when failed_count + 1 >= 5 then now() + interval '5 minutes' else null end
    where term = a.term and student_no = a.student_no;
    perform pg_sleep(0.4);
    return jsonb_build_object('status', 'invalid');
  end if;
  update student_accounts set failed_count = 0, locked_until = null, last_login_at = now()
    where term = a.term and student_no = a.student_no;
  return jsonb_build_object(
    'status', 'ok',
    'student_no', a.student_no,
    'term', a.term,
    'token', cgl_new_session('student', a.student_id, interval '180 days'),
    'student', (select to_jsonb(s) from students s where s.id = a.student_id)
  );
end $$;

-- ---------- classmates board (students may see only these columns) ----------
create or replace function class_roster(p_term text default null)
returns table (id uuid, name text, class_name text, avatar text, xp int, level int, badges jsonb, missions jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare v_me uuid; v_term text;
begin
  v_me := cgl_me();
  if v_me is not null then
    select s.term into v_term from students s where s.id = v_me;
  elsif cgl_is_teacher() then
    v_term := coalesce(p_term, cgl_current_term());
  else
    raise exception 'SESSION_REQUIRED';
  end if;
  return query
    select s.id, s.name, s.class_name, s.avatar, s.xp, s.level, s.badges, s.missions, s.updated_at
    from students s where s.term is not distinct from v_term
    order by s.name;
end $$;

-- ---------- a student cannot rename themselves or move class/term ----------
-- (not SECURITY DEFINER on purpose: current_user is then the API role)
create or replace function cgl_students_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not cgl_is_teacher() then
    new.name := old.name;
    new.class_name := old.class_name;
    new.student_code := old.student_code;
    new.term := old.term;
  end if;
  return new;
end $$;
drop trigger if exists trg_students_guard on students;
create trigger trg_students_guard before update on students
  for each row execute function cgl_students_guard();

-- ---------- policies ----------
-- students
drop policy if exists "cgl read students" on students;
drop policy if exists "cgl insert students" on students;
drop policy if exists "cgl update students" on students;
drop policy if exists "cgl delete students" on students;
create policy "cgl read students" on students for select
  using (id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl insert students" on students for insert
  with check (id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl update students" on students for update
  using (id = (select cgl_me()) or (select cgl_is_teacher()))
  with check (id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl delete students" on students for delete
  using ((select cgl_is_teacher()));

-- mission_attempts
drop policy if exists "cgl read attempts" on mission_attempts;
drop policy if exists "cgl insert attempts" on mission_attempts;
drop policy if exists "cgl delete attempts" on mission_attempts;
create policy "cgl read attempts" on mission_attempts for select
  using (student_id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl insert attempts" on mission_attempts for insert
  with check (student_id = (select cgl_me()));
create policy "cgl delete attempts" on mission_attempts for delete
  using ((select cgl_is_teacher()));

-- reflections
drop policy if exists "cgl read reflections" on reflections;
drop policy if exists "cgl insert reflections" on reflections;
drop policy if exists "cgl delete reflections" on reflections;
create policy "cgl read reflections" on reflections for select
  using (student_id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl insert reflections" on reflections for insert
  with check (student_id = (select cgl_me()));
create policy "cgl delete reflections" on reflections for delete
  using ((select cgl_is_teacher()));

-- projects: classmates may read each other's work (peer feedback); only the owner edits
drop policy if exists "cgl read projects" on projects;
drop policy if exists "cgl insert projects" on projects;
drop policy if exists "cgl update projects" on projects;
drop policy if exists "cgl delete projects" on projects;
create policy "cgl read projects" on projects for select
  using ((select cgl_me()) is not null or (select cgl_is_teacher()));
create policy "cgl insert projects" on projects for insert
  with check (student_id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl update projects" on projects for update
  using (student_id = (select cgl_me()) or (select cgl_is_teacher()))
  with check (student_id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl delete projects" on projects for delete
  using (student_id = (select cgl_me()) or (select cgl_is_teacher()));

-- peer_feedback: readable by the class, written only in your own name
drop policy if exists "cgl read peer_feedback" on peer_feedback;
drop policy if exists "cgl insert peer_feedback" on peer_feedback;
drop policy if exists "cgl delete peer_feedback" on peer_feedback;
create policy "cgl read peer_feedback" on peer_feedback for select
  using ((select cgl_me()) is not null or (select cgl_is_teacher()));
create policy "cgl insert peer_feedback" on peer_feedback for insert
  with check (reviewer_student_id = (select cgl_me()));
create policy "cgl delete peer_feedback" on peer_feedback for delete
  using ((select cgl_is_teacher()));

-- rubric_scores: teacher only
drop policy if exists "cgl teacher rubric_scores" on rubric_scores;
create policy "cgl teacher rubric_scores" on rubric_scores for all
  using ((select cgl_is_teacher())) with check ((select cgl_is_teacher()));

-- satisfaction_survey
drop policy if exists "cgl read satisfaction_survey" on satisfaction_survey;
drop policy if exists "cgl insert satisfaction_survey" on satisfaction_survey;
drop policy if exists "cgl update satisfaction_survey" on satisfaction_survey;
drop policy if exists "cgl delete satisfaction_survey" on satisfaction_survey;
create policy "cgl read satisfaction_survey" on satisfaction_survey for select
  using (student_id = (select cgl_me()) or (select cgl_is_teacher()));
create policy "cgl insert satisfaction_survey" on satisfaction_survey for insert
  with check (student_id = (select cgl_me()));
create policy "cgl update satisfaction_survey" on satisfaction_survey for update
  using (student_id = (select cgl_me())) with check (student_id = (select cgl_me()));
create policy "cgl delete satisfaction_survey" on satisfaction_survey for delete
  using ((select cgl_is_teacher()));

grant execute on function cgl_me() to anon, authenticated;
grant execute on function cgl_is_teacher() to anon, authenticated;
grant execute on function cgl_whoami() to anon, authenticated;
grant execute on function cgl_logout(text) to anon, authenticated;
grant execute on function teacher_login(text) to anon, authenticated;
grant execute on function teacher_set_pin(text, text) to anon, authenticated;
grant execute on function student_login(text, text) to anon, authenticated;
grant execute on function class_roster(text) to anon, authenticated;

-- ---------- Phase: teacher can wipe one student's progress ----------
-- For accounts used for a demo/test by mistake. Keeps the login; the student starts from zero.
create or replace function teacher_reset_progress(p_pin text, p_student_no text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  perform cgl_check_pin(p_pin);
  select student_id into v_id from student_accounts where student_no = trim(p_student_no);
  if v_id is null then raise exception 'ACCOUNT_NOT_FOUND'; end if;
  delete from mission_attempts where student_id = v_id;
  delete from reflections where student_id = v_id;
  delete from peer_feedback where reviewer_student_id = v_id;
  delete from projects where student_id = v_id;
  delete from rubric_scores where student_id = v_id;
  delete from satisfaction_survey where student_id = v_id;
  update students set xp = 0, level = 1, green_energy = 0, badges = '[]', missions = '{}',
    pre_test = null, post_test = null, green_habits = null, coding_lab = null, drafts = null, arcade = null,
    updated_at = now()
  where id = v_id;
  -- sign the account out everywhere so no open tab re-uploads the old progress
  delete from cgl_sessions where kind = 'student' and student_id = v_id;
end $$;
grant execute on function teacher_reset_progress(text, text) to anon, authenticated;

-- ---------- Phase: class leaderboard (Truck Rally in M1) ----------
-- Best attempt per classmate for one mission: most correct, then fastest.
-- Shows only a first name (no surname, no student number). Top 10 + your own row.
create or replace function class_leaderboard(p_mission text)
returns table(pos int, nick text, correct int, seconds int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with me as (select id, class_name, term from students where id = cgl_me()),
  best as (
    select distinct on (a.student_id) a.student_id, a.correct_count, a.time_seconds
    from mission_attempts a
    join students s on s.id = a.student_id
    join me on s.class_name = me.class_name and s.term is not distinct from me.term
    where a.mission_id = p_mission
    order by a.student_id, a.correct_count desc, a.time_seconds asc
  ),
  ranked as (
    select (row_number() over (order by correct_count desc, time_seconds asc))::int as pos, student_id, correct_count, time_seconds
    from best
  )
  select r.pos,
    split_part(regexp_replace(trim(s.name), '^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นางสาว|นาย|น\.ส\.)\s*', ''), ' ', 1),
    r.correct_count, r.time_seconds, r.student_id = (select id from me)
  from ranked r join students s on s.id = r.student_id
  where r.pos <= 10 or r.student_id = (select id from me)
  order by r.pos
$$;
grant execute on function class_leaderboard(text) to anon, authenticated;

-- ---------- Phase: news from the teacher (map page) ----------
-- Short messages every logged-in student can read; only the teacher writes them.
create table if not exists cgl_news (
  id bigint generated always as identity primary key,
  body text not null check (char_length(body) between 1 and 300),
  pic text not null default 'megaphone' check (pic ~ '^[a-z0-9_]{1,40}$'),
  class_name text,          -- null = every class
  until date,               -- last day it is shown; null = until removed
  created_at timestamptz not null default now()
);
alter table cgl_news enable row level security;
drop policy if exists "cgl read news" on cgl_news;
drop policy if exists "cgl write news" on cgl_news;
drop policy if exists "cgl delete news" on cgl_news;
create policy "cgl read news" on cgl_news for select
  using ((select cgl_me()) is not null or (select cgl_is_teacher()));
create policy "cgl write news" on cgl_news for insert
  with check ((select cgl_is_teacher()));
create policy "cgl delete news" on cgl_news for delete
  using ((select cgl_is_teacher()));
grant select, insert, delete on cgl_news to anon, authenticated;
