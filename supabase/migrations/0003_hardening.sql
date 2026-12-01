-- Limits who can call which database function through the Supabase API.
-- Run after 0001_init.sql. Safe to run more than once.

-- The app calls these as a signed-in client or the owner. Nobody who is
-- signed out needs them.
revoke execute on function
  public.add_slot(uuid, uuid), public.remove_slot(uuid, uuid),
  public.set_coming(uuid, boolean, uuid), public.book_single(uuid, uuid),
  public.add_pause(date, date, uuid), public.remove_pause(uuid),
  public.update_my_profile(text, text), public.cancel_session(uuid),
  public.return_visit(uuid)
  from public, anon;
grant execute on function
  public.add_slot(uuid, uuid), public.remove_slot(uuid, uuid),
  public.set_coming(uuid, boolean, uuid), public.book_single(uuid, uuid),
  public.add_pause(date, date, uuid), public.remove_pause(uuid),
  public.update_my_profile(text, text), public.cancel_session(uuid),
  public.return_visit(uuid)
  to authenticated;

-- Internal helpers: only other database functions use them. (is_admin stays
-- callable because the row level security policies call it.)
revoke execute on function
  public.acting_for(uuid), public.spots_taken(uuid),
  public.usable_pass(uuid, timestamptz), public.handle_new_user()
  from public, anon, authenticated;

alter function public.cutoff() set search_path = '';
alter function public.horizon_weeks() set search_path = '';
alter function public.studio_tz() set search_path = '';
alter function public.takes_spot(public.attendance_status) set search_path = '';
