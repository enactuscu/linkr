-- =====================================================================
-- LINKR  -  0001  Core schema
-- Run order: 0001_schema.sql -> 0002_rls.sql -> 0003_functions.sql -> 0004_integrity_guards.sql -> 0005_api_grants.sql
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles: one row per auth user, holds the role
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('student', 'business')),
  full_name   text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- student_profiles
-- ---------------------------------------------------------------------
create table if not exists public.student_profiles (
  id                      uuid primary key references public.profiles(id) on delete cascade,
  university              text,
  department              text,
  interests               text[] not null default '{}',
  experience              text,
  avatar_url              text,
  campus_network_size     integer not null default 0 check (campus_network_size >= 0),
  rating                  numeric(2,1) not null default 4.5 check (rating between 0 and 5),
  completed_opportunities integer not null default 0,
  created_at              timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- business_profiles
-- ---------------------------------------------------------------------
create table if not exists public.business_profiles (
  id             uuid primary key references public.profiles(id) on delete cascade,
  business_name  text not null,
  industry       text,
  description    text,
  location       text,
  logo_url       text,
  rating         numeric(2,1) not null default 4.5 check (rating between 0 and 5),
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- student_skills
-- ---------------------------------------------------------------------
create table if not exists public.student_skills (
  student_id  uuid not null references public.student_profiles(id) on delete cascade,
  skill       text not null check (char_length(skill) between 1 and 60),
  primary key (student_id, skill)
);

-- ---------------------------------------------------------------------
-- opportunities  (type: sales = campus sales, service = digital service)
-- ---------------------------------------------------------------------
create table if not exists public.opportunities (
  id                    uuid primary key default gen_random_uuid(),
  business_id           uuid not null references public.business_profiles(id) on delete cascade,
  type                  text not null check (type in ('sales', 'service')),
  title                 text not null check (char_length(title) between 3 and 160),
  description           text not null default '',
  university            text,
  product               text,
  preferred_experience  text,
  target_audience       text,
  compensation_type     text not null check (compensation_type in ('commission', 'fixed')),
  compensation_amount   numeric(12,2) not null check (compensation_amount >= 0),
  target_students       integer not null default 1 check (target_students >= 1),
  deadline              date,
  status                text not null default 'open' check (status in ('open', 'closed')),
  created_at            timestamptz not null default now()
);
create index if not exists opportunities_business_idx on public.opportunities(business_id);
create index if not exists opportunities_status_idx   on public.opportunities(status);

create table if not exists public.opportunity_skills (
  opportunity_id  uuid not null references public.opportunities(id) on delete cascade,
  skill           text not null check (char_length(skill) between 1 and 60),
  primary key (opportunity_id, skill)
);

-- ---------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------
create table if not exists public.applications (
  id              uuid primary key default gen_random_uuid(),
  opportunity_id  uuid not null references public.opportunities(id) on delete cascade,
  student_id      uuid not null references public.student_profiles(id) on delete cascade,
  status          text not null default 'pending'
                  check (status in ('pending', 'accepted', 'rejected', 'completed')),
  message         text,
  referral_code   text unique,
  created_at      timestamptz not null default now(),
  decided_at      timestamptz,
  unique (opportunity_id, student_id)
);
create index if not exists applications_student_idx     on public.applications(student_id);
create index if not exists applications_opportunity_idx on public.applications(opportunity_id);

-- ---------------------------------------------------------------------
-- sales  (one row per successful sale made with a student's referral code)
-- ---------------------------------------------------------------------
create table if not exists public.sales (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications(id) on delete cascade,
  opportunity_id  uuid not null references public.opportunities(id) on delete cascade,
  student_id      uuid not null references public.student_profiles(id) on delete cascade,
  amount          numeric(12,2) not null check (amount >= 0),   -- commission earned for this sale
  recorded_at     timestamptz not null default now()
);
create index if not exists sales_student_idx     on public.sales(student_id);
create index if not exists sales_opportunity_idx on public.sales(opportunity_id);

-- ---------------------------------------------------------------------
-- earnings  (ledger of what a student has earned; tracking only, no real payments)
-- ---------------------------------------------------------------------
create table if not exists public.earnings (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.student_profiles(id) on delete cascade,
  opportunity_id  uuid not null references public.opportunities(id) on delete cascade,
  application_id  uuid references public.applications(id) on delete set null,
  sale_id         uuid references public.sales(id) on delete cascade,
  amount          numeric(12,2) not null check (amount >= 0),
  kind            text not null check (kind in ('commission', 'project_payment')),
  created_at      timestamptz not null default now()
);
create index if not exists earnings_student_idx on public.earnings(student_id);

-- ---------------------------------------------------------------------
-- ai_matches  (cache of Gemini results so the demo is fast and reliable)
-- ---------------------------------------------------------------------
create table if not exists public.ai_matches (
  id              uuid primary key default gen_random_uuid(),
  opportunity_id  uuid not null references public.opportunities(id) on delete cascade,
  student_id      uuid not null references public.student_profiles(id) on delete cascade,
  score           integer not null check (score between 0 and 100),
  explanation     text not null,
  strengths       text[] not null default '{}',
  gaps            text[] not null default '{}',
  input_hash      text not null,   -- hash of the opportunity + student data that produced this score
  model           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (opportunity_id, student_id)
);
create index if not exists ai_matches_student_idx on public.ai_matches(student_id);
create index if not exists ai_matches_opp_idx     on public.ai_matches(opportunity_id);

-- ---------------------------------------------------------------------
-- Auto-create profile rows when someone signs up (role + name come from
-- the sign-up form via user metadata). SECURITY DEFINER so it works before
-- the user has a session.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role  text := coalesce(new.raw_user_meta_data->>'role', 'student');
  v_name  text := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
begin
  if v_role not in ('student', 'business') then
    v_role := 'student';
  end if;

  insert into public.profiles (id, role, full_name) values (new.id, v_role, v_name);

  if v_role = 'student' then
    insert into public.student_profiles (id, university)
    values (new.id, nullif(trim(new.raw_user_meta_data->>'university'), ''));
  else
    insert into public.business_profiles (id, business_name)
    values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'business_name'), ''), v_name));
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent users from changing their own role after sign-up.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'role cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- ---------------------------------------------------------------------
-- Applications: stamp decision time and issue a unique referral code when a
-- student is accepted into a SALES campaign (e.g. LINKR-EMMANUEL).
-- ---------------------------------------------------------------------
create or replace function public.application_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type   text;
  v_name   text;
  v_base   text;
  v_code   text;
  v_n      integer := 1;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status and old.status = 'pending' then
    new.decided_at := now();
  end if;
  if tg_op = 'INSERT' and new.status <> 'pending' then
    new.decided_at := now();
  end if;

  if new.status in ('accepted', 'completed') and new.referral_code is null then
    select o.type into v_type from public.opportunities o where o.id = new.opportunity_id;
    if v_type = 'sales' then
      select p.full_name into v_name from public.profiles p where p.id = new.student_id;
      v_base := 'LINKR-' || upper(regexp_replace(split_part(coalesce(v_name, 'STUDENT'), ' ', 1), '[^A-Za-z0-9]', '', 'g'));
      if v_base = 'LINKR-' then v_base := 'LINKR-STUDENT'; end if;
      v_code := v_base;
      while exists (select 1 from public.applications a where a.referral_code = v_code) loop
        v_n := v_n + 1;
        v_code := v_base || '-' || v_n;
      end loop;
      new.referral_code := v_code;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists applications_before_write on public.applications;
create trigger applications_before_write
  before insert or update on public.applications
  for each row execute function public.application_before_write();
