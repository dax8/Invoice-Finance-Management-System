-- The auth service may write app_metadata (role, customer_id, supplier_id) AFTER inserting the user,
-- so the profile must be (re)synced on update too, not only on insert.
-- app_metadata can only be set with the service role, so this is safe to trust.

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Updates that carry no role (e.g. provider bookkeeping) must not reset an existing profile.
  if tg_op = 'UPDATE' and not (new.raw_app_meta_data ? 'role') then
    return new;
  end if;

  insert into profiles (id, full_name, role, customer_id, supplier_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'customer')::user_role,
    nullif(new.raw_app_meta_data ->> 'customer_id', '')::uuid,
    nullif(new.raw_app_meta_data ->> 'supplier_id', '')::uuid
  )
  on conflict (id) do update
    set role        = excluded.role,
        customer_id = excluded.customer_id,
        supplier_id = excluded.supplier_id,
        full_name   = coalesce(excluded.full_name, profiles.full_name);
  return new;
end $$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of raw_app_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data is distinct from new.raw_app_meta_data)
  execute function handle_new_user();

-- One-off repair of profiles created before this fix (matched by name; safe to re-run).
update profiles set role = 'admin', customer_id = null, supplier_id = null where full_name = 'IMA tech Admin';
update profiles p set role = 'customer', customer_id = c.id, supplier_id = null from customers c where p.full_name = c.name;
update profiles p set role = 'supplier', supplier_id = s.id, customer_id = null from suppliers s where p.full_name = s.name;
