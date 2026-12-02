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
-- =====================================================================
-- LINKR  -  0002  Row Level Security
-- Every table is locked down. The browser/anon key can only do what these
-- policies allow. Sensitive writes (sales, earnings, AI cache) are done by
-- SECURITY DEFINER functions or by the server using the service-role key.
-- =====================================================================

alter table public.profiles           enable row level security;
alter table public.student_profiles   enable row level security;
alter table public.business_profiles  enable row level security;
alter table public.student_skills     enable row level security;
alter table public.opportunities      enable row level security;
alter table public.opportunity_skills enable row level security;
alter table public.applications       enable row level security;
alter table public.sales              enable row level security;
alter table public.earnings           enable row level security;
alter table public.ai_matches         enable row level security;

-- Helper: does the current user own this opportunity?
create or replace function public.owns_opportunity(p_opportunity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.opportunities o
    where o.id = p_opportunity_id and o.business_id = auth.uid()
  );
$$;

-- profiles -------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- student_profiles -----------------------------------------------------
drop policy if exists student_profiles_select on public.student_profiles;
create policy student_profiles_select on public.student_profiles
  for select to authenticated using (true);

drop policy if exists student_profiles_insert_own on public.student_profiles;
create policy student_profiles_insert_own on public.student_profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists student_profiles_update_own on public.student_profiles;
create policy student_profiles_update_own on public.student_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- business_profiles ----------------------------------------------------
drop policy if exists business_profiles_select on public.business_profiles;
create policy business_profiles_select on public.business_profiles
  for select to authenticated using (true);

drop policy if exists business_profiles_insert_own on public.business_profiles;
create policy business_profiles_insert_own on public.business_profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists business_profiles_update_own on public.business_profiles;
create policy business_profiles_update_own on public.business_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- student_skills -------------------------------------------------------
drop policy if exists student_skills_select on public.student_skills;
create policy student_skills_select on public.student_skills
  for select to authenticated using (true);

drop policy if exists student_skills_write_own on public.student_skills;
create policy student_skills_write_own on public.student_skills
  for all to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid());

-- opportunities --------------------------------------------------------
drop policy if exists opportunities_select on public.opportunities;
create policy opportunities_select on public.opportunities
  for select to authenticated using (true);

drop policy if exists opportunities_insert_own on public.opportunities;
create policy opportunities_insert_own on public.opportunities
  for insert to authenticated with check (business_id = auth.uid());

drop policy if exists opportunities_update_own on public.opportunities;
create policy opportunities_update_own on public.opportunities
  for update to authenticated using (business_id = auth.uid()) with check (business_id = auth.uid());

drop policy if exists opportunities_delete_own on public.opportunities;
create policy opportunities_delete_own on public.opportunities
  for delete to authenticated using (business_id = auth.uid());

-- opportunity_skills ---------------------------------------------------
drop policy if exists opportunity_skills_select on public.opportunity_skills;
create policy opportunity_skills_select on public.opportunity_skills
  for select to authenticated using (true);

drop policy if exists opportunity_skills_write_owner on public.opportunity_skills;
create policy opportunity_skills_write_owner on public.opportunity_skills
  for all to authenticated
  using (public.owns_opportunity(opportunity_id))
  with check (public.owns_opportunity(opportunity_id));

-- applications ---------------------------------------------------------
drop policy if exists applications_select on public.applications;
create policy applications_select on public.applications
  for select to authenticated
  using (student_id = auth.uid() or public.owns_opportunity(opportunity_id));

-- A student can only apply as themselves, as "pending", with no referral code.
drop policy if exists applications_insert_student on public.applications;
create policy applications_insert_student on public.applications
  for insert to authenticated
  with check (student_id = auth.uid() and status = 'pending' and referral_code is null);

-- A business can select a candidate directly for one of its own opportunities.
-- (No referral_code condition here: the BEFORE INSERT trigger fills the code in before
-- this check runs, so such a condition would always fail for accepted rows.)
drop policy if exists applications_insert_business on public.applications;
create policy applications_insert_business on public.applications
  for insert to authenticated
  with check (public.owns_opportunity(opportunity_id));

-- Only the owning business decides (accept / reject).
drop policy if exists applications_update_owner on public.applications;
create policy applications_update_owner on public.applications
  for update to authenticated
  using (public.owns_opportunity(opportunity_id))
  with check (public.owns_opportunity(opportunity_id));

-- sales / earnings: read-only for clients; written by functions in 0003 ---
drop policy if exists sales_select on public.sales;
create policy sales_select on public.sales
  for select to authenticated
  using (student_id = auth.uid() or public.owns_opportunity(opportunity_id));

drop policy if exists earnings_select on public.earnings;
create policy earnings_select on public.earnings
  for select to authenticated
  using (student_id = auth.uid() or public.owns_opportunity(opportunity_id));

-- ai_matches: read-only for clients. Writes come from the server route
-- handlers using the service-role key (so a user can never forge a score).
drop policy if exists ai_matches_select on public.ai_matches;
create policy ai_matches_select on public.ai_matches
  for select to authenticated
  using (student_id = auth.uid() or public.owns_opportunity(opportunity_id));
-- =====================================================================
-- LINKR  -  0003  Sales and earnings functions
-- No real payments are processed. These functions only TRACK sales and
-- earnings for the demo. They run as SECURITY DEFINER but check that the
-- caller owns the opportunity.
-- =====================================================================

-- Record one or more successful sales against an accepted ambassador.
create or replace function public.record_sale(p_application_id uuid, p_quantity integer default 1)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a   public.applications%rowtype;
  o   public.opportunities%rowtype;
  i   integer;
  sid uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then
    raise exception 'quantity must be between 1 and 100';
  end if;

  select * into a from public.applications where id = p_application_id;
  if not found then
    raise exception 'application not found';
  end if;

  select * into o from public.opportunities where id = a.opportunity_id;
  if o.business_id <> auth.uid() then
    raise exception 'not allowed: you do not own this opportunity';
  end if;
  if o.type <> 'sales' then
    raise exception 'only campus sales campaigns track sales';
  end if;
  if a.status <> 'accepted' then
    raise exception 'student is not an accepted ambassador';
  end if;

  for i in 1..p_quantity loop
    insert into public.sales (application_id, opportunity_id, student_id, amount)
    values (a.id, o.id, a.student_id, o.compensation_amount)
    returning id into sid;

    insert into public.earnings (student_id, opportunity_id, application_id, sale_id, amount, kind)
    values (a.student_id, o.id, a.id, sid, o.compensation_amount, 'commission');
  end loop;

  return jsonb_build_object(
    'recorded', p_quantity,
    'amount', p_quantity * o.compensation_amount
  );
end;
$$;

-- Mark a digital-service project as completed and log the (demo) payout.
create or replace function public.complete_service(p_application_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.applications%rowtype;
  o public.opportunities%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into a from public.applications where id = p_application_id;
  if not found then
    raise exception 'application not found';
  end if;

  select * into o from public.opportunities where id = a.opportunity_id;
  if o.business_id <> auth.uid() then
    raise exception 'not allowed: you do not own this opportunity';
  end if;
  if o.type <> 'service' then
    raise exception 'only digital service projects can be completed this way';
  end if;
  if a.status <> 'accepted' then
    raise exception 'student is not accepted on this project';
  end if;

  update public.applications set status = 'completed' where id = a.id;

  insert into public.earnings (student_id, opportunity_id, application_id, amount, kind)
  values (a.student_id, o.id, a.id, o.compensation_amount, 'project_payment');

  update public.student_profiles
     set completed_opportunities = completed_opportunities + 1
   where id = a.student_id;

  return jsonb_build_object('completed', true, 'amount', o.compensation_amount);
end;
$$;

revoke all on function public.record_sale(uuid, integer) from public;
revoke all on function public.complete_service(uuid) from public;
grant execute on function public.record_sale(uuid, integer) to authenticated;
grant execute on function public.complete_service(uuid) to authenticated;

-- =====================================================================
-- LINKR  -  0004  Integrity guards
-- RLS decides WHICH rows a user may write; these triggers decide WHICH
-- COLUMNS and WHICH status changes are allowed when the write comes straight
-- from a signed-in client (role "authenticated" or "anon").
--
-- Trusted writers are not affected:
--   * SECURITY DEFINER functions (record_sale, complete_service, the sign-up
--     trigger) run as the function owner, not as "authenticated".
--   * The server's service-role client runs as "service_role".
--
-- These guard functions must NOT be SECURITY DEFINER, otherwise current_user
-- would be the owner and every check would be skipped.
-- =====================================================================

create or replace function public.is_client_role()
returns boolean
language sql
stable
as $$
  select current_user in ('authenticated', 'anon');
$$;

-- ---------------------------------------------------------------------
-- Profile stats (rating, completed_opportunities) feed AI scoring and are
-- shown to other users, so users cannot edit their own.
-- ---------------------------------------------------------------------
create or replace function public.guard_student_profile_stats()
returns trigger
language plpgsql
as $$
begin
  if public.is_client_role() then
    if new.rating is distinct from old.rating then
      raise exception 'rating cannot be changed by the user';
    end if;
    if new.completed_opportunities is distinct from old.completed_opportunities then
      raise exception 'completed_opportunities cannot be changed by the user';
    end if;
    if new.id is distinct from old.id then
      raise exception 'id cannot be changed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists student_profiles_guard_stats on public.student_profiles;
create trigger student_profiles_guard_stats
  before update on public.student_profiles
  for each row execute function public.guard_student_profile_stats();

create or replace function public.guard_business_profile_stats()
returns trigger
language plpgsql
as $$
begin
  if public.is_client_role() then
    if new.rating is distinct from old.rating then
      raise exception 'rating cannot be changed by the user';
    end if;
    if new.id is distinct from old.id then
      raise exception 'id cannot be changed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists business_profiles_guard_stats on public.business_profiles;
create trigger business_profiles_guard_stats
  before update on public.business_profiles
  for each row execute function public.guard_business_profile_stats();

-- ---------------------------------------------------------------------
-- Applications.
-- From a client:
--   INSERT  - never with status 'completed'; referral_code is always issued
--             by the system (cleared here, then filled by
--             application_before_write).
--   UPDATE  - only the status may change, only to 'accepted' or 'rejected',
--             and never on a completed application. 'completed' is set only
--             by complete_service(), which also logs the payout.
--
-- Trigger name starts with "applications_a_" so it fires BEFORE
-- "applications_before_write" (Postgres fires same-event triggers in
-- name order), i.e. before the referral code is generated.
-- ---------------------------------------------------------------------
create or replace function public.guard_application_write()
returns trigger
language plpgsql
as $$
begin
  if not public.is_client_role() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'completed' then
      raise exception 'an application cannot be created as completed';
    end if;
    new.referral_code := null;
    return new;
  end if;

  -- UPDATE
  if new.opportunity_id is distinct from old.opportunity_id
     or new.student_id is distinct from old.student_id then
    raise exception 'the student or opportunity of an application cannot be changed';
  end if;
  if new.referral_code is distinct from old.referral_code then
    raise exception 'referral codes are issued by the system';
  end if;
  if new.message is distinct from old.message
     or new.created_at is distinct from old.created_at
     or new.decided_at is distinct from old.decided_at then
    raise exception 'only the application status can be changed';
  end if;
  if new.status is distinct from old.status then
    if old.status = 'completed' then
      raise exception 'a completed application cannot be changed';
    end if;
    if new.status not in ('accepted', 'rejected') then
      raise exception 'status can only be set to accepted or rejected';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists applications_a_guard on public.applications;
create trigger applications_a_guard
  before insert or update on public.applications
  for each row execute function public.guard_application_write();

-- =====================================================================
-- LINKR  -  0005  API role privileges
-- Newer Supabase projects no longer grant the API roles access to tables
-- created in SQL, so every request fails with "permission denied" until
-- these grants exist. Safe to re-run.
--
--   authenticated - signed-in users. Table access is still limited row by
--                   row by the RLS policies in 0002 and the guards in 0004
--                   (e.g. sales/earnings have no insert policy, so clients
--                   still cannot write them).
--   service_role  - the server's secret key (AI service, seed script).
--   anon          - signed-out visitors. LINKR's policies only cover
--                   signed-in users, so anon gets no table access.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Functions used by RLS policies, triggers and the app.
grant execute on function public.owns_opportunity(uuid)             to authenticated, service_role;
grant execute on function public.is_client_role()                   to authenticated, anon, service_role;
grant execute on function public.record_sale(uuid, integer)         to authenticated, service_role;
grant execute on function public.complete_service(uuid)             to authenticated, service_role;
