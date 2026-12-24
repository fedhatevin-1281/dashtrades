create table public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_usd numeric(12, 2) not null check (amount_usd > 0),
  amount_kes numeric(12, 2) not null,
  phone_number text not null check (phone_number ~ '^254[17][0-9]{8}$'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references public.profiles(id)
);

create index withdrawal_requests_status_created_idx
  on public.withdrawal_requests (status, created_at desc);
create index withdrawal_requests_user_created_idx
  on public.withdrawal_requests (user_id, created_at desc);

alter table public.withdrawal_requests enable row level security;

create policy "Users can read their own withdrawal requests"
on public.withdrawal_requests for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.withdrawal_requests from anon, authenticated;
grant select on public.withdrawal_requests to authenticated;
grant all on public.withdrawal_requests to service_role;

create function public.request_withdrawal_atomic(
  p_user_id uuid,
  p_amount_usd numeric
)
returns table (request_id uuid, amount_usd numeric, amount_kes numeric, balance_usd numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_balance numeric(12, 2);
  updated_balance numeric(12, 2);
  saved_phone text;
  created_id uuid := gen_random_uuid();
  kes_amount numeric(12, 2);
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and auth.uid() is distinct from p_user_id then
    raise exception 'user_mismatch';
  end if;
  if p_amount_usd is null or p_amount_usd <= 0
    or p_amount_usd > 1000000 or round(p_amount_usd, 2) <> p_amount_usd then
    raise exception 'invalid_withdrawal_amount';
  end if;

  select profile.balance_usd, profile.phone
    into current_balance, saved_phone
    from public.profiles as profile
    where profile.id = p_user_id
    for update;
  if not found then
    raise exception 'profile_not_found';
  end if;
  if saved_phone is null or saved_phone !~ '^254[17][0-9]{8}$' then
    raise exception 'phone_missing';
  end if;
  if not exists (
    select 1 from public.trades as trade where trade.user_id = p_user_id
  ) then
    raise exception 'real_trade_required';
  end if;
  if current_balance < p_amount_usd then
    raise exception 'insufficient_balance';
  end if;

  updated_balance := current_balance - p_amount_usd;
  kes_amount := round(p_amount_usd * 129, 2);
  update public.profiles as profile
    set balance_usd = updated_balance
    where profile.id = p_user_id;
  insert into public.withdrawal_requests (
    id, user_id, amount_usd, amount_kes, phone_number
  ) values (
    created_id, p_user_id, p_amount_usd, kes_amount, saved_phone
  );

  return query select created_id, p_amount_usd, kes_amount, updated_balance;
end;
$$;

create function public.admin_list_withdrawal_requests(p_limit integer default 200)
returns table (
  request_id uuid,
  user_id uuid,
  email text,
  amount_usd numeric,
  amount_kes numeric,
  phone_number text,
  status text,
  created_at timestamptz,
  processed_at timestamptz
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
  select request.id, request.user_id, profile.email, request.amount_usd,
    request.amount_kes, request.phone_number, request.status, request.created_at,
    request.processed_at
  from public.withdrawal_requests as request
  join public.profiles as profile on profile.id = request.user_id
  order by request.created_at desc
  limit greatest(1, least(coalesce(p_limit, 200), 500));
end;
$$;

create function public.admin_review_withdrawal_request(
  p_admin_id uuid,
  p_request_id uuid,
  p_action text
)
returns table (request_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  request_amount numeric(12, 2);
  current_status text;
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and (auth.uid() is null or p_admin_id is distinct from auth.uid()) then
    raise exception 'admin_required';
  end if;
  if not exists (
    select 1 from public.profiles as admin_profile
    where admin_profile.id = p_admin_id and admin_profile.role = 'admin'
  ) then
    raise exception 'admin_required';
  end if;
  if p_action is null or p_action not in ('paid', 'rejected') then
    raise exception 'invalid_withdrawal_action';
  end if;

  select request.user_id, request.amount_usd, request.status
    into target_user_id, request_amount, current_status
    from public.withdrawal_requests as request
    where request.id = p_request_id
    for update;
  if not found then
    raise exception 'withdrawal_request_not_found';
  end if;
  if current_status <> 'pending' then
    raise exception 'withdrawal_request_already_processed';
  end if;

  if p_action = 'rejected' then
    update public.profiles as profile
      set balance_usd = profile.balance_usd + request_amount
      where profile.id = target_user_id;
    if not found then
      raise exception 'profile_not_found';
    end if;
  end if;

  update public.withdrawal_requests as request
    set status = p_action, processed_at = now(), processed_by = p_admin_id
    where request.id = p_request_id;

  return query select p_request_id, p_action;
end;
$$;

revoke all on function public.request_withdrawal_atomic(uuid, numeric) from public, anon, authenticated;
revoke all on function public.admin_list_withdrawal_requests(integer) from public, anon, authenticated;
revoke all on function public.admin_review_withdrawal_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.request_withdrawal_atomic(uuid, numeric) to service_role;
grant execute on function public.admin_list_withdrawal_requests(integer) to service_role;
grant execute on function public.admin_review_withdrawal_request(uuid, uuid, text) to service_role;
