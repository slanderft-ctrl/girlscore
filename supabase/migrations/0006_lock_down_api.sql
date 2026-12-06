-- Hardening, run after 0005.
-- Visitors (anon) only ever read through the API; every write goes through server
-- code (service role) or SECURITY DEFINER functions. Remove their table write grants
-- as a second line of defence behind row level security.
revoke insert, update, delete, truncate on all tables in schema public from anon;
-- Signed-in users keep write access on tables (RLS decides who: the owner's admin pages),
-- but the read-only views must never be writable.
revoke insert, update, delete, truncate on public.week_slots, public.session_spots, public.group_time_spots from authenticated;
-- Internal helper, not meant to be called through the API
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
