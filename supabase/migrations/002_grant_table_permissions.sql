-- Grant table permissions to Supabase `authenticated` role.
-- Row Level Security (RLS) policies on every table still enforce auth.uid() = user_id.

grant usage on schema public to anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.expenses to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;
grant select, insert, update, delete on table public.sync_metadata to authenticated;

notify pgrst, 'reload schema';
