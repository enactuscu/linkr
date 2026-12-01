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
