-- Grant table and sequence permissions to Supabase `authenticated` and `service_role` roles.
-- Row Level Security (RLS) policies on every table still enforce auth.uid() = user_id.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.expenses to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;
grant select, insert, update, delete on table public.sync_metadata to authenticated;

grant all on table public.profiles to service_role;
grant all on table public.categories to service_role;
grant all on table public.expenses to service_role;
grant all on table public.budgets to service_role;
grant all on table public.sync_metadata to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

notify pgrst, 'reload schema';
