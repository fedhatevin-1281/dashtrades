create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  phone text,
  role text not null default 'user' check (role in ('user', 'admin')),
  engine_tier text not null default 'standard' check (engine_tier in ('standard', 'premium')),
  engine_granted_by uuid references public.profiles(id),
  engine_granted_at timestamptz,
  balance_usd numeric(12, 2) not null default 0.00 check (balance_usd >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_engine_grant_consistency check (
    (engine_tier = 'standard' and engine_granted_by is null and engine_granted_at is null)
    or (engine_tier = 'premium' and engine_granted_by is not null and engine_granted_at is not null)
  )
);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  method text not null check (method in ('stk_push', 'manual_admin')),
  provider text not null default 'makamescopay',
  provider_ref text unique,
  mpesa_receipt text,
  amount_usd numeric(12, 2) not null check (amount_usd >= 4.00),
  amount_kes numeric(12, 2) not null,
  exchange_rate numeric(8, 4) not null default 129,
  phone_number text,
  reference_code text not null unique,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  created_by_admin uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.trades (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  volatility text not null check (
    volatility in ('10', '10_1s', '25', '25_1s', '50', '50_1s', '75', '75_1s', '100', '100_1s')
  ),
  contract_type text not null check (contract_type in ('even_odd', 'match_differ', 'over_under')),
  prediction text not null,
  stake_usd numeric(12, 2) not null check (stake_usd > 0),
  payout_usd numeric(12, 2) not null check (payout_usd >= 0),
  profit_usd numeric(12, 2) not null,
  outcome text not null check (outcome in ('WIN', 'LOSS')),
  result_digit integer not null check (result_digit between 0 and 9),
  engine_used text not null check (engine_used in ('standard', 'premium')),
  created_at timestamptz not null default now()
);

create table public.engine_access_logs (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  changed_by_admin_id uuid not null references public.profiles(id),
  previous_tier text not null check (previous_tier in ('standard', 'premium')),
  new_tier text not null check (new_tier in ('standard', 'premium')),
  created_at timestamptz not null default now()
);

create index deposits_user_created_idx on public.deposits (user_id, created_at desc);
create index deposits_completed_idx on public.deposits (status, method);
create index trades_user_created_idx on public.trades (user_id, created_at desc);
create index profiles_email_idx on public.profiles (lower(email));

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create function public.set_deposit_amount_kes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.exchange_rate := 129;
  new.amount_kes := round(new.amount_usd * 129, 2);
  return new;
end;
$$;

create trigger deposits_set_amount_kes
before insert or update of amount_usd, amount_kes, exchange_rate on public.deposits
for each row execute function public.set_deposit_amount_kes();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, phone, role, engine_tier)
  values (
    new.id,
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    'user',
    'standard'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.deposits enable row level security;
alter table public.trades enable row level security;
alter table public.engine_access_logs enable row level security;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users can read their own deposits"
on public.deposits for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can read their own trades"
on public.trades for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.deposits, public.trades, public.engine_access_logs
from anon, authenticated;

grant select (id, email, phone, role, balance_usd, created_at, updated_at)
on public.profiles to authenticated;
grant select (
  id, user_id, method, mpesa_receipt, amount_usd, amount_kes, exchange_rate,
  phone_number, reference_code, status, created_at
) on public.deposits to authenticated;
grant select (
  id, user_id, volatility, contract_type, prediction, stake_usd, payout_usd,
  profit_usd, outcome, result_digit, created_at
) on public.trades to authenticated;
grant all on public.profiles, public.deposits, public.trades, public.engine_access_logs
to service_role;

create function public.execute_trade_atomic(
  p_user_id uuid,
  p_trade_id uuid,
  p_engine_tier text,
  p_volatility text,
  p_contract_type text,
  p_prediction text,
  p_stake_usd numeric,
  p_is_win boolean,
  p_result_digit integer
)
returns table (
  trade_id uuid,
  outcome text,
  result_digit integer,
  payout_usd numeric,
  profit_usd numeric,
  balance_usd numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_balance numeric(12, 2);
  actual_tier text;
  prediction_wins boolean;
  calculated_payout numeric(12, 2);
  calculated_profit numeric(12, 2);
  updated_balance numeric(12, 2);
begin
  select p.balance_usd,
    case when p.engine_tier = 'premium' then 'premium' else 'standard' end
  into current_balance, actual_tier
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'profile_not_found';
  end if;
  if p_engine_tier is distinct from actual_tier then
    raise exception 'engine_tier_changed';
  end if;
  if p_stake_usd <= 0 or round(p_stake_usd, 2) <> p_stake_usd then
    raise exception 'invalid_stake';
  end if;
  if p_volatility not in ('10', '10_1s', '25', '25_1s', '50', '50_1s', '75', '75_1s', '100', '100_1s') then
    raise exception 'invalid_volatility';
  end if;
  if p_result_digit not between 0 and 9 then
    raise exception 'invalid_result_digit';
  end if;

  if p_contract_type = 'even_odd' and p_prediction in ('even', 'odd') then
    prediction_wins := ((p_result_digit % 2 = 0) = (p_prediction = 'even'));
  elsif p_contract_type = 'over_under' and p_prediction in ('over', 'under') then
    prediction_wins := ((p_result_digit >= 5) = (p_prediction = 'over'));
  elsif p_contract_type = 'match_differ'
      and p_prediction ~ '^(match|differ):[0-9]$' then
    prediction_wins := (
      (p_result_digit = substring(p_prediction from 7 for 1)::integer)
      = (substring(p_prediction from 1 for 5) = 'match')
    );
  else
    raise exception 'invalid_prediction';
  end if;
  if prediction_wins is distinct from p_is_win then
    raise exception 'inconsistent_trade_result';
  end if;

  if current_balance < p_stake_usd then
    raise exception 'insufficient_balance';
  end if;

  calculated_payout := case when p_is_win then round(p_stake_usd * 2, 2) else 0 end;
  calculated_profit := calculated_payout - p_stake_usd;
  updated_balance := current_balance - p_stake_usd + calculated_payout;

  update public.profiles
  set balance_usd = updated_balance
  where id = p_user_id;

  insert into public.trades (
    id, user_id, volatility, contract_type, prediction, stake_usd, payout_usd,
    profit_usd, outcome, result_digit, engine_used
  ) values (
    p_trade_id, p_user_id, p_volatility, p_contract_type, p_prediction, p_stake_usd,
    calculated_payout, calculated_profit,
    case when p_is_win then 'WIN' else 'LOSS' end,
    p_result_digit, actual_tier
  );

  return query select p_trade_id,
    case when p_is_win then 'WIN' else 'LOSS' end,
    p_result_digit, calculated_payout, calculated_profit, updated_balance;
end;
$$;

create function public.complete_stk_deposit_atomic(
  p_reference_code text,
  p_provider_ref text,
  p_mpesa_receipt text,
  p_success boolean
)
returns table (status text, credited boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  deposit_row public.deposits%rowtype;
begin
  select * into deposit_row
  from public.deposits d
  where d.method = 'stk_push'
    and (d.reference_code = p_reference_code or (p_provider_ref is not null and d.provider_ref = p_provider_ref))
  order by d.created_at desc
  limit 1
  for update;

  if not found then
    raise exception 'deposit_not_found';
  end if;

  if deposit_row.status = 'completed' then
    return query select 'completed'::text, false;
    return;
  end if;
  if deposit_row.status = 'failed' then
    return query select 'failed'::text, false;
    return;
  end if;

  if p_success then
    update public.deposits
      set status = 'completed',
          provider_ref = coalesce(p_provider_ref, provider_ref),
          mpesa_receipt = p_mpesa_receipt
      where id = deposit_row.id;
    update public.profiles
      set balance_usd = balance_usd + deposit_row.amount_usd
      where id = deposit_row.user_id;
    return query select 'completed'::text, true;
  else
    update public.deposits
      set status = 'failed',
          provider_ref = coalesce(p_provider_ref, provider_ref)
      where id = deposit_row.id;
    return query select 'failed'::text, false;
  end if;
end;
$$;

create function public.admin_manual_deposit_atomic(
  p_admin_id uuid,
  p_user_id uuid,
  p_amount_usd numeric,
  p_reference_code text
)
returns table (deposit_id uuid, amount_usd numeric, amount_kes numeric, balance_usd numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  credited_balance numeric(12, 2);
  created_id uuid := gen_random_uuid();
  kes_amount numeric(12, 2);
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'admin') then
    raise exception 'admin_required';
  end if;
  if p_amount_usd < 4 or round(p_amount_usd, 2) <> p_amount_usd then
    raise exception 'invalid_deposit_amount';
  end if;

  update public.profiles
    set balance_usd = balance_usd + p_amount_usd
    where id = p_user_id
    returning balance_usd into credited_balance;
  if not found then
    raise exception 'profile_not_found';
  end if;

  kes_amount := round(p_amount_usd * 129, 2);
  insert into public.deposits (
    id, user_id, method, amount_usd, amount_kes, exchange_rate, reference_code,
    status, created_by_admin
  ) values (
    created_id, p_user_id, 'manual_admin', p_amount_usd, kes_amount, 129,
    p_reference_code, 'completed', p_admin_id
  );

  return query select created_id, p_amount_usd, kes_amount, credited_balance;
end;
$$;

create function public.admin_set_engine_tier(
  p_admin_id uuid,
  p_target_user_id uuid,
  p_new_tier text
)
returns table (user_id uuid, engine_tier text, engine_granted_by uuid, engine_granted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_value text;
  changed_at timestamptz;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'admin') then
    raise exception 'admin_required';
  end if;
  if p_new_tier not in ('standard', 'premium') then
    raise exception 'invalid_engine_tier';
  end if;

  select coalesce(p.engine_tier, 'standard') into previous_value
  from public.profiles p
  where p.id = p_target_user_id
  for update;
  if not found then
    raise exception 'profile_not_found';
  end if;

  changed_at := case when p_new_tier = 'premium' then now() else null end;
  update public.profiles
    set engine_tier = p_new_tier,
        engine_granted_by = case when p_new_tier = 'premium' then p_admin_id else null end,
        engine_granted_at = changed_at
    where id = p_target_user_id;

  insert into public.engine_access_logs (
    target_user_id, changed_by_admin_id, previous_tier, new_tier
  ) values (p_target_user_id, p_admin_id, previous_value, p_new_tier);

  return query select p_target_user_id, p_new_tier,
    case when p_new_tier = 'premium' then p_admin_id else null end,
    changed_at;
end;
$$;

create function public.admin_get_analytics()
returns table (
  total_deposits_usd numeric,
  total_deposits_kes numeric,
  manual_deposits_total_usd numeric,
  manual_deposits_total_kes numeric,
  automatic_stk_deposits_total_usd numeric,
  automatic_stk_deposits_total_kes numeric
)
language sql
security definer
set search_path = ''
as $$
  select
    coalesce(sum(d.amount_usd), 0)::numeric,
    coalesce(sum(d.amount_usd * 129), 0)::numeric,
    coalesce(sum(d.amount_usd) filter (where d.method = 'manual_admin'), 0)::numeric,
    coalesce(sum(d.amount_usd * 129) filter (where d.method = 'manual_admin'), 0)::numeric,
    coalesce(sum(d.amount_usd) filter (where d.method = 'stk_push'), 0)::numeric,
    coalesce(sum(d.amount_usd * 129) filter (where d.method = 'stk_push'), 0)::numeric
  from public.deposits d
  where d.status = 'completed';
$$;

create function public.admin_list_users(p_search text default null)
returns table (
  id uuid,
  email text,
  balance_usd numeric,
  total_deposited_usd numeric,
  engine_tier text,
  engine_granted_by uuid,
  engine_granted_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select p.id, p.email, p.balance_usd,
    coalesce(sum(d.amount_usd) filter (where d.status = 'completed'), 0)::numeric,
    case when p.engine_tier = 'premium' then 'premium' else 'standard' end,
    p.engine_granted_by, p.engine_granted_at
  from public.profiles p
  left join public.deposits d on d.user_id = p.id
  where p_search is null
    or p.email ilike '%' || replace(replace(replace(p_search, '\', '\\'), '%', '\%'), '_', '\_') || '%'
  group by p.id
  order by p.created_at desc
  limit 200;
$$;

revoke all on function public.execute_trade_atomic(uuid, uuid, text, text, text, text, numeric, boolean, integer) from public, anon, authenticated;
revoke all on function public.complete_stk_deposit_atomic(text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_manual_deposit_atomic(uuid, uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.admin_set_engine_tier(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_get_analytics() from public, anon, authenticated;
revoke all on function public.admin_list_users(text) from public, anon, authenticated;

grant execute on function public.execute_trade_atomic(uuid, uuid, text, text, text, text, numeric, boolean, integer) to service_role;
grant execute on function public.complete_stk_deposit_atomic(text, text, text, boolean) to service_role;
grant execute on function public.admin_manual_deposit_atomic(uuid, uuid, numeric, text) to service_role;
grant execute on function public.admin_set_engine_tier(uuid, uuid, text) to service_role;
grant execute on function public.admin_get_analytics() to service_role;
grant execute on function public.admin_list_users(text) to service_role;
