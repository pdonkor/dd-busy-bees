-- Newer Supabase projects no longer give the API roles table privileges by default
-- (tables are not exposed to the Data API unless granted). Every query from the app
-- was failing with "permission denied". Grant them explicitly; row-level security
-- still decides which rows each signed-in user can see or change.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges for role postgres in schema public
  grant all on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Keep the deliberate restrictions from earlier migrations.
revoke all on all tables in schema public from anon;
revoke all on public.pickup_pins, public.pickup_pin_attempts from anon, authenticated;
revoke insert, update, delete, truncate on public.audit_log from authenticated;
revoke insert, update, delete, truncate on public.consent_records from anon, authenticated;
