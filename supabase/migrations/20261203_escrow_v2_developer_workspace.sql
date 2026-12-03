-- Escrow v2 + PRIVIUM developer workspace.
-- Apply after the PRIVIUM base schema (organizations, organization_members, treasury_accounts,
-- transactions, get_user_organization_ids, check_user_role) and 20260829_deed_purchases.sql.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. One mint per escrow deposit (written only by the avalanche edge function)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.deed_mint_claims (
  deposit_tx_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  deed_address text not null,
  wallet_address text not null,
  shares numeric not null,
  mint_tx_hash text,
  created_at timestamptz not null default now()
);

alter table public.deed_mint_claims enable row level security;

drop policy if exists "Users can read own mint claims" on public.deed_mint_claims;
create policy "Users can read own mint claims"
  on public.deed_mint_claims for select
  to authenticated
  using (auth.uid() = user_id);
-- No insert/update policy: only the service role (edge function) writes here.

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Developer projects: a PRIVIUM organization linked to a BlockAcre property escrow
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.developer_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  property_id text not null,
  escrow_address text not null,
  developer_wallet text not null,
  -- Treasury account that receives verified escrow releases. Created on first sync.
  treasury_account_id uuid references public.treasury_accounts (id) on delete set null,
  -- True when the wallet signature matched escrow.developer() on Fuji at link time.
  verified_on_chain boolean not null default false,
  linked_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  -- One developer org per property, so a release is never booked by two orgs.
  unique (property_id)
);

create index if not exists developer_projects_org_idx on public.developer_projects (organization_id);

alter table public.developer_projects enable row level security;

drop policy if exists "Members can read their org projects" on public.developer_projects;
create policy "Members can read their org projects"
  on public.developer_projects for select
  to authenticated
  using (organization_id = any (public.get_user_organization_ids()));

drop policy if exists "Admins can unlink projects" on public.developer_projects;
create policy "Admins can unlink projects"
  on public.developer_projects for delete
  to authenticated
  using (public.check_user_role(organization_id, array['admin']));
-- Linking goes through the avalanche edge function (wallet signature check), so no insert policy.

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Idempotent escrow release -> treasury inflow
-- ─────────────────────────────────────────────────────────────────────────────
-- If the base schema restricts transactions.type with a CHECK (type = ANY (ARRAY[...])),
-- add 'escrow_release' to it. No-op when there is no such constraint or it already allows it.
do $$
declare
  c record;
  def text;
begin
  for c in
    select con.conname, pg_get_constraintdef(con.oid) as d
    from pg_constraint con
    where con.conrelid = 'public.transactions'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~ '\mtype\M'
  loop
    if position('escrow_release' in c.d) = 0 and position('ARRAY[' in c.d) > 0 then
      def := replace(c.d, 'ARRAY[', 'ARRAY[''escrow_release''::text, ');
      execute format('alter table public.transactions drop constraint %I', c.conname);
      execute format('alter table public.transactions add constraint %I %s', c.conname, def);
    end if;
  end loop;
end $$;

create unique index if not exists transactions_escrow_release_once
  on public.transactions (organization_id, (metadata ->> 'escrow'), (metadata ->> 'milestone_index'))
  where type = 'escrow_release';

-- Called by the avalanche edge function (service role) only after it has read the release
-- from the escrow contract on Fuji. Returns true if a new inflow was recorded.
create or replace function public.apply_escrow_release(
  p_project_id uuid,
  p_milestone_index integer,
  p_amount numeric,
  p_fee numeric,
  p_proof_hash text,
  p_tx_hash text,
  p_actor uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project public.developer_projects%rowtype;
  v_account uuid;
  v_inserted uuid;
begin
  select * into v_project from public.developer_projects where id = p_project_id for update;
  if not found then
    raise exception 'unknown project %', p_project_id;
  end if;

  v_account := v_project.treasury_account_id;
  if v_account is null then
    insert into public.treasury_accounts (organization_id, name, type, currency, balance)
    values (v_project.organization_id, 'Escrow receipts · ' || v_project.property_id, 'operating', 'USDC', 0)
    returning id into v_account;
    update public.developer_projects set treasury_account_id = v_account where id = p_project_id;
  end if;

  insert into public.transactions (
    organization_id, destination_account_id, amount, currency, type, status,
    description, created_by, completed_at, tx_hash, metadata
  ) values (
    v_project.organization_id, v_account, p_amount, 'USDC', 'escrow_release', 'completed',
    'Milestone ' || (p_milestone_index + 1) || ' released from ' || v_project.property_id || ' escrow',
    p_actor, now(), p_tx_hash,
    jsonb_build_object(
      'escrow', lower(v_project.escrow_address),
      'milestone_index', p_milestone_index::text,
      'property_id', v_project.property_id,
      'fee', p_fee,
      'proof_hash', p_proof_hash
    )
  )
  on conflict do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return false;
  end if;

  update public.treasury_accounts set balance = balance + p_amount where id = v_account;
  return true;
end;
$$;

revoke all on function public.apply_escrow_release(uuid, integer, numeric, numeric, text, text, uuid) from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Investor verification (KYC gate). Enforced at mint only when the edge function
--    has REQUIRE_KYC=true. Investors submit; only operators (service role) verify.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.investor_verifications (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  country text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.investor_verifications enable row level security;

drop policy if exists "Users read own verification" on public.investor_verifications;
create policy "Users read own verification"
  on public.investor_verifications for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users submit own verification as pending" on public.investor_verifications;
create policy "Users submit own verification as pending"
  on public.investor_verifications for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending' and reviewed_at is null);
-- No user update policy: status changes come from operators via the service role.
