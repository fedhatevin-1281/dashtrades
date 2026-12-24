create or replace function public.admin_manual_deposit_atomic(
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
  if coalesce(auth.role(), '') <> 'service_role'
    and (auth.uid() is null or p_admin_id is distinct from auth.uid()) then
    raise exception 'admin_required';
  end if;
  if not exists (
    select 1
    from public.profiles as admin_profile
    where admin_profile.id = p_admin_id and admin_profile.role = 'admin'
  ) then
    raise exception 'admin_required';
  end if;
  if p_amount_usd < 4 or p_amount_usd > 1000000 or round(p_amount_usd, 2) <> p_amount_usd then
    raise exception 'invalid_deposit_amount';
  end if;

  update public.profiles as target_profile
    set balance_usd = target_profile.balance_usd + p_amount_usd
    where target_profile.id = p_user_id
    returning target_profile.balance_usd into credited_balance;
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

create or replace function public.admin_list_users(p_search text default null)
returns table (
  id uuid,
  email text,
  balance_usd numeric,
  total_deposited_usd numeric,
  engine_tier text,
  engine_granted_by uuid,
  engine_granted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and not exists (
      select 1
      from public.profiles as admin_profile
      where admin_profile.id = auth.uid() and admin_profile.role = 'admin'
    ) then
    raise exception 'admin_required';
  end if;
  if p_search is not null and length(p_search) > 120 then
    raise exception 'search_query_too_long';
  end if;

  return query
  select p.id, p.email, p.balance_usd,
    coalesce(sum(d.amount_usd) filter (where d.status = 'completed'), 0)::numeric,
    case when p.engine_tier = 'premium' then 'premium' else 'standard' end,
    p.engine_granted_by, p.engine_granted_at
  from public.profiles as p
  left join public.deposits as d on d.user_id = p.id
  where p_search is null
    or p.email ilike '%' || replace(replace(replace(p_search, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    or p.id::text ilike '%' || replace(replace(replace(p_search, '\', '\\'), '%', '\%'), '_', '\_') || '%'
  group by p.id
  order by p.created_at desc
  limit 200;
end;
$$;

create or replace function public.admin_list_deposits(p_limit integer default 200)
returns table (
  id uuid,
  user_id uuid,
  email text,
  amount_usd numeric,
  amount_kes numeric,
  method text,
  phone_number text,
  mpesa_receipt text,
  reference_code text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and not exists (
      select 1
      from public.profiles as admin_profile
      where admin_profile.id = auth.uid() and admin_profile.role = 'admin'
    ) then
    raise exception 'admin_required';
  end if;

  return query
  select d.id, d.user_id, p.email, d.amount_usd, d.amount_kes, d.method,
    d.phone_number, d.mpesa_receipt, d.reference_code, d.status, d.created_at
  from public.deposits as d
  join public.profiles as p on p.id = d.user_id
  order by d.created_at desc
  limit greatest(1, least(coalesce(p_limit, 200), 500));
end;
$$;
