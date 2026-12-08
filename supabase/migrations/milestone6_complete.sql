-- Milestone 6 Migration: Wallet-to-Wallet Transfers & Friend IOUs
-- Safe, idempotent SQL for Supabase SQL Editor.

-- 1. Update public.transactions for Wallet-to-Wallet Transfers
alter table public.transactions
  add column if not exists to_wallet_id uuid references public.wallets(id) on delete set null;

create index if not exists idx_transactions_to_wallet_id
  on public.transactions(to_wallet_id);

-- Allow category_id to be NULL when logging a transfer between wallets
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'transactions'
      and column_name = 'category_id'
      and is_nullable = 'NO'
  ) then
    alter table public.transactions alter column category_id drop not null;
  end if;
end $$;

-- Update existing kind / type check constraints on public.transactions to allow 'transfer'
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.transactions'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ~* '\mkind\M'
        or pg_get_constraintdef(oid) ~* '\mtype\M'
      )
  loop
    execute format('alter table public.transactions drop constraint if exists %I', c.conname);
  end loop;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'transactions'
      and column_name = 'kind'
  ) then
    alter table public.transactions
      add constraint transactions_kind_check
      check (kind in ('income', 'expense', 'transfer'));
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'transactions'
      and column_name = 'type'
  ) then
    alter table public.transactions
      add constraint transactions_type_check
      check (type in ('income', 'expense', 'transfer'));
  end if;
end $$;

-- 2. New public.ious table for Friend IOUs
create table if not exists public.ious (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_name text not null,
  amount numeric(12, 2) not null check (amount > 0),
  direction text not null check (direction in ('owed_to_me', 'i_owe')),
  note text,
  status text not null default 'pending' check (status in ('pending', 'settled')),
  settled_wallet_id uuid references public.wallets(id) on delete set null,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ious_user_status_created
  on public.ious(user_id, status, created_at desc);

alter table public.ious enable row level security;

drop policy if exists "Users can select own ious" on public.ious;
create policy "Users can select own ious"
  on public.ious
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own ious" on public.ious;
create policy "Users can insert own ious"
  on public.ious
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own ious" on public.ious;
create policy "Users can update own ious"
  on public.ious
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own ious" on public.ious;
create policy "Users can delete own ious"
  on public.ious
  for delete
  to authenticated
  using (auth.uid() = user_id);

