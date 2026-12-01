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
