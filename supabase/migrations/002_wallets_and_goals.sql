-- Migration 002: Wallets, Savings Goals, Goal Contributions, and Transaction Wallet Link

-- 1. Wallets table
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'upi', 'other')),
  balance numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  constraint wallets_user_name_unique unique (user_id, name)
);

create index if not exists idx_wallets_user_id on public.wallets(user_id);

alter table public.wallets enable row level security;

drop policy if exists "Users can manage own wallets" on public.wallets;
create policy "Users can manage own wallets"
  on public.wallets
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Savings Goals table
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric(12, 2) not null check (target_amount > 0),
  saved_amount numeric(12, 2) not null default 0 check (saved_amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_savings_goals_user_id on public.savings_goals(user_id);

alter table public.savings_goals enable row level security;

drop policy if exists "Users can manage own savings goals" on public.savings_goals;
create policy "Users can manage own savings goals"
  on public.savings_goals
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Goal Contributions table
create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_goal_contributions_user_goal
  on public.goal_contributions(user_id, goal_id, occurred_on desc);

alter table public.goal_contributions enable row level security;

drop policy if exists "Users can manage own goal contributions" on public.goal_contributions;
create policy "Users can manage own goal contributions"
  on public.goal_contributions
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Link transactions to wallets
alter table public.transactions
  add column if not exists wallet_id uuid references public.wallets(id) on delete set null;

create index if not exists idx_transactions_wallet_id on public.transactions(wallet_id);

