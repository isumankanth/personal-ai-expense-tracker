-- Personal AI Expense Tracker: Initial PostgreSQL Schema, Triggers & RLS Policies
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

-- Extensions
create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- A. profiles
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================================
-- B. categories
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  icon text not null default 'tag',
  color text not null default '#2563EB',
  parent_id uuid null references public.categories(id) on delete cascade,
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_categories_user_id on public.categories(user_id);
create index if not exists idx_categories_parent_id on public.categories(parent_id);

-- Enforce unique category names per user (root vs subcategory scopes)
create unique index if not exists uq_categories_user_root_name
  on public.categories(user_id, lower(trim(name)))
  where parent_id is null;

create unique index if not exists uq_categories_user_sub_name
  on public.categories(user_id, parent_id, lower(trim(name)))
  where parent_id is not null;

drop trigger if exists set_categories_updated_at on public.categories;
create trigger set_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

drop policy if exists "Users can view their own categories" on public.categories;
create policy "Users can view their own categories"
  on public.categories for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own categories" on public.categories;
create policy "Users can insert their own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own categories" on public.categories;
create policy "Users can update their own categories"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own categories" on public.categories;
create policy "Users can delete their own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- C. expenses
-- ============================================================================
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'INR',
  description text not null check (char_length(trim(description)) > 0),
  category_id uuid null references public.categories(id) on delete set null,
  expense_date date not null,
  expense_time time not null,
  payment_method text not null default 'unknown'
    check (payment_method in ('cash', 'upi', 'debit_card', 'credit_card', 'bank_transfer', 'other', 'unknown')),
  transaction_type text not null default 'expense'
    check (transaction_type in ('expense', 'refund', 'income')),
  notes text null,
  original_input text null,
  input_method text not null default 'manual'
    check (input_method in ('voice', 'text', 'manual')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz null
);

create index if not exists idx_expenses_user_date
  on public.expenses(user_id, expense_date desc, expense_time desc);
create index if not exists idx_expenses_user_category
  on public.expenses(user_id, category_id);
create index if not exists idx_expenses_user_active
  on public.expenses(user_id)
  where deleted_at is null;

drop trigger if exists set_expenses_updated_at on public.expenses;
create trigger set_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

alter table public.expenses enable row level security;

drop policy if exists "Users can view their own expenses" on public.expenses;
create policy "Users can view their own expenses"
  on public.expenses for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own expenses" on public.expenses;
create policy "Users can insert their own expenses"
  on public.expenses for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own expenses" on public.expenses;
create policy "Users can update their own expenses"
  on public.expenses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own expenses" on public.expenses;
create policy "Users can delete their own expenses"
  on public.expenses for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- D. budgets
-- ============================================================================
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid null references public.categories(id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  budget_month date not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_budgets_user_month on public.budgets(user_id, budget_month);

create unique index if not exists uq_budgets_user_monthly_total
  on public.budgets(user_id, budget_month)
  where category_id is null;

create unique index if not exists uq_budgets_user_category_month
  on public.budgets(user_id, category_id, budget_month)
  where category_id is not null;

drop trigger if exists set_budgets_updated_at on public.budgets;
create trigger set_budgets_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

alter table public.budgets enable row level security;

drop policy if exists "Users can view their own budgets" on public.budgets;
create policy "Users can view their own budgets"
  on public.budgets for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own budgets" on public.budgets;
create policy "Users can insert their own budgets"
  on public.budgets for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own budgets" on public.budgets;
create policy "Users can update their own budgets"
  on public.budgets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own budgets" on public.budgets;
create policy "Users can delete their own budgets"
  on public.budgets for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- E. sync_metadata
-- ============================================================================
create table if not exists public.sync_metadata (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  last_synced_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, device_id)
);

drop trigger if exists set_sync_metadata_updated_at on public.sync_metadata;
create trigger set_sync_metadata_updated_at
  before update on public.sync_metadata
  for each row execute function public.set_updated_at();

alter table public.sync_metadata enable row level security;

drop policy if exists "Users can manage their own sync metadata" on public.sync_metadata;
create policy "Users can manage their own sync metadata"
  on public.sync_metadata for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- Auto-create profile and seed default categories on user signup
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_food uuid;
  v_transport uuid;
  v_shopping uuid;
  v_bills uuid;
  v_health uuid;
  v_entertainment uuid;
  v_education uuid;
  v_personal uuid;
  v_travel uuid;
begin
  insert into public.profiles (id, display_name, currency, timezone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'INR',
    'Asia/Kolkata'
  )
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Food & Drinks', 'utensils', '#EA580C', true)
  returning id into v_food;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Breakfast', 'coffee', '#EA580C', v_food, true),
    (new.id, 'Lunch', 'utensils', '#EA580C', v_food, true),
    (new.id, 'Dinner', 'utensils', '#EA580C', v_food, true),
    (new.id, 'Tea and Coffee', 'coffee', '#EA580C', v_food, true),
    (new.id, 'Snacks', 'cookie', '#EA580C', v_food, true),
    (new.id, 'Restaurants', 'utensils', '#EA580C', v_food, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Transportation', 'car', '#2563EB', true)
  returning id into v_transport;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Petrol', 'fuel', '#2563EB', v_transport, true),
    (new.id, 'Bus', 'bus', '#2563EB', v_transport, true),
    (new.id, 'Train', 'train', '#2563EB', v_transport, true),
    (new.id, 'Auto', 'car', '#2563EB', v_transport, true),
    (new.id, 'Taxi', 'car', '#2563EB', v_transport, true),
    (new.id, 'Parking', 'parking-circle', '#2563EB', v_transport, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Shopping', 'shopping-bag', '#7C3AED', true)
  returning id into v_shopping;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Clothing', 'shirt', '#7C3AED', v_shopping, true),
    (new.id, 'Electronics', 'smartphone', '#7C3AED', v_shopping, true),
    (new.id, 'Accessories', 'shopping-bag', '#7C3AED', v_shopping, true),
    (new.id, 'Personal shopping', 'shopping-bag', '#7C3AED', v_shopping, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Bills & Utilities', 'zap', '#0891B2', true)
  returning id into v_bills;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Electricity', 'zap', '#0891B2', v_bills, true),
    (new.id, 'Internet', 'wifi', '#0891B2', v_bills, true),
    (new.id, 'Mobile recharge', 'smartphone', '#0891B2', v_bills, true),
    (new.id, 'Water', 'droplet', '#0891B2', v_bills, true),
    (new.id, 'Rent', 'home', '#0891B2', v_bills, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Health', 'heart-pulse', '#DC2626', true)
  returning id into v_health;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Medicines', 'pill', '#DC2626', v_health, true),
    (new.id, 'Doctor', 'stethoscope', '#DC2626', v_health, true),
    (new.id, 'Hospital', 'hospital', '#DC2626', v_health, true),
    (new.id, 'Personal care', 'heart-pulse', '#DC2626', v_health, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Entertainment', 'film', '#DB2777', true)
  returning id into v_entertainment;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Movies', 'film', '#DB2777', v_entertainment, true),
    (new.id, 'Games', 'gamepad-2', '#DB2777', v_entertainment, true),
    (new.id, 'Subscriptions', 'repeat', '#DB2777', v_entertainment, true),
    (new.id, 'Events', 'ticket', '#DB2777', v_entertainment, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Education', 'book-open', '#0D9488', true)
  returning id into v_education;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Books', 'book-open', '#0D9488', v_education, true),
    (new.id, 'Courses', 'graduation-cap', '#0D9488', v_education, true),
    (new.id, 'Training', 'award', '#0D9488', v_education, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Personal', 'user', '#4F46E5', true)
  returning id into v_personal;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Grooming', 'scissors', '#4F46E5', v_personal, true),
    (new.id, 'Other personal expenses', 'user', '#4F46E5', v_personal, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Travel', 'plane', '#0284C7', true)
  returning id into v_travel;

  insert into public.categories (user_id, name, icon, color, parent_id, is_default) values
    (new.id, 'Hotels', 'bed', '#0284C7', v_travel, true),
    (new.id, 'Trips', 'map', '#0284C7', v_travel, true),
    (new.id, 'Other travel expenses', 'plane', '#0284C7', v_travel, true);

  insert into public.categories (user_id, name, icon, color, is_default)
  values (new.id, 'Family & Others', 'users', '#64748B', true);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Ensure authenticated role has table privileges (RLS enforces per-user row isolation)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.expenses to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;
grant select, insert, update, delete on table public.sync_metadata to authenticated;
grant all on table public.profiles, public.categories, public.expenses, public.budgets, public.sync_metadata to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Reload PostgREST schema cache so API endpoints see new tables immediately
notify pgrst, 'reload schema';
