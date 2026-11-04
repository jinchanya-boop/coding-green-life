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

-- Row Level Security: enable and add permissive policies for now.
-- Tighten these (e.g. scope by auth.uid() / teacher role) before real classroom rollout.
alter table students enable row level security;
alter table mission_attempts enable row level security;
alter table reflections enable row level security;

drop policy if exists "allow all students" on students;
create policy "allow all students" on students for all using (true) with check (true);
drop policy if exists "allow all attempts" on mission_attempts;
create policy "allow all attempts" on mission_attempts for all using (true) with check (true);
drop policy if exists "allow all reflections" on reflections;
create policy "allow all reflections" on reflections for all using (true) with check (true);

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
create policy "allow all projects" on projects for all using (true) with check (true);
drop policy if exists "allow all peer_feedback" on peer_feedback;
create policy "allow all peer_feedback" on peer_feedback for all using (true) with check (true);
drop policy if exists "allow all rubric_scores" on rubric_scores;
create policy "allow all rubric_scores" on rubric_scores for all using (true) with check (true);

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
create policy "allow all satisfaction_survey" on satisfaction_survey for all using (true) with check (true);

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

create or replace function teacher_verify_pin(p_pin text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform cgl_check_pin(p_pin);
  return true;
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
grant execute on function teacher_verify_pin(text) to anon, authenticated;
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
