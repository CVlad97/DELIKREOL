-- Align status checks with the existing drivers/relay_points CHECK constraints ('active').
-- Reinstall the same self-activation protection with the canonical status.
create or replace function private.guard_driver_activation_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  permitted_fields text[] := array[
    'is_available', 'current_latitude', 'current_longitude',
    'current_location', 'available_from', 'available_until'
  ];
begin
  if actor is null or private.is_delikreol_admin() then return new; end if;
  if old.user_id is distinct from actor then
    raise exception 'Driver ownership required' using errcode = '42501';
  end if;
  if (to_jsonb(new) - permitted_fields) is distinct from (to_jsonb(old) - permitted_fields) then
    raise exception 'Driver activation and identity fields require administrator approval' using errcode = '42501';
  end if;
  if new.is_available is true and (
    new.is_active is distinct from true
    or new.status is distinct from 'active'
    or nullif(btrim(coalesce(new.insurance_policy_number, '')), '') is null
    or new.insurance_expiry_date is null
    or new.insurance_expiry_date < current_date
  ) then
    raise exception 'Validated active courier with current insurance required' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_driver_activation_update() from public, anon, authenticated;

-- Only an insured, enabled driver can accept a paid order in their commune.
create or replace function public.accept_delivery_mission(p_delivery_id uuid)
returns public.deliveries
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_driver public.drivers;
  v_delivery public.deliveries;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  select * into v_driver
  from public.drivers
  where user_id = (select auth.uid())
    and is_active = true
    and status = 'active'
    and is_available = true
    and nullif(btrim(coalesce(insurance_policy_number, '')), '') is not null
    and insurance_expiry_date >= current_date
  limit 1;
  if v_driver.id is null then
    raise exception 'Validated, insured and available driver required' using errcode = '42501';
  end if;
  update public.deliveries d
  set driver_id = v_driver.id, status = 'assigned', assigned_at = now()
  from public.orders o
  where d.id = p_delivery_id
    and d.order_id = o.id
    and d.status = 'pending'
    and d.driver_id is null
    and o.customer_commune = v_driver.commune
    and o.payment_status in ('paid', 'paid_external')
    and o.status in ('confirmed', 'preparing', 'ready')
  returning d.* into v_delivery;
  if v_delivery.id is null then
    raise exception 'Mission unavailable, unpaid, unconfirmed or outside your commune' using errcode = '42501';
  end if;
  return v_delivery;
end;
$$;
revoke all on function public.accept_delivery_mission(uuid) from public, anon;
grant execute on function public.accept_delivery_mission(uuid) to authenticated;
