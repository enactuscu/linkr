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
