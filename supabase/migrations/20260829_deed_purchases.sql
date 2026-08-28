-- Phase 1: persist Fuji deed mints per investor.
-- Apply in the Supabase SQL editor if the table does not already exist.

create table if not exists public.deed_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id text not null,
  symbol text not null,
  deed_address text not null,
  wallet_address text not null,
  kes_amount numeric not null,
  shares numeric not null,
  tx_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists deed_purchases_user_id_idx on public.deed_purchases (user_id);
create index if not exists deed_purchases_tx_hash_idx on public.deed_purchases (tx_hash);

alter table public.deed_purchases enable row level security;

drop policy if exists "Users can insert own deed purchases" on public.deed_purchases;
create policy "Users can insert own deed purchases"
  on public.deed_purchases for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can read own deed purchases" on public.deed_purchases;
create policy "Users can read own deed purchases"
  on public.deed_purchases for select
  to authenticated
  using (auth.uid() = user_id);
