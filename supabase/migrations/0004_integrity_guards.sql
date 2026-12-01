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
