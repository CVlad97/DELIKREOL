-- DELIKREOL: a courier may toggle availability and update coordinates, but never self-approve.
-- Administrative activation remains governed by existing admin RLS policies.
create or replace function private.guard_driver_activation_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  permitted_fields text[] := array[
    'is_available', 'current_latitude', 'current_longitude',
    'current_location', 'available_from', 'available_until'
  ];
begin
  -- Trusted service-role jobs have no customer uid; approved admins may manage profiles.
  if actor is null or private.is_delikreol_admin() then
    return new;
  end if;
  if old.user_id is distinct from actor then
    raise exception 'Driver ownership required' using errcode = '42501';
  end if;
  if (to_jsonb(new) - permitted_fields) is distinct from (to_jsonb(old) - permitted_fields) then
    raise exception 'Driver activation and identity fields require administrator approval' using errcode = '42501';
  end if;
  if new.is_available is true and (
    new.is_active is distinct from true
    or new.status is distinct from 'actif'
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
drop trigger if exists drivers_protect_activation on public.drivers;
create trigger drivers_protect_activation
before update on public.drivers
for each row execute function private.guard_driver_activation_update();
comment on function private.guard_driver_activation_update() is
  'Blocks self-activation and unauthorized identity/insurance edits; only validated insured couriers can self-set availability.';
