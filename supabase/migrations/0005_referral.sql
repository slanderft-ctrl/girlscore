-- Referral codes: someone who asks for a new time and promises to bring friends gets a code.
-- Friends enter it when they sign up; the owner then gives the discount by hand.
-- Run after 0004.

create function public.new_referral_code() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
    from generate_series(1, 6)
$$;
revoke execute on function public.new_referral_code() from public, anon, authenticated;

alter table public.time_requests add column referral_code text not null default public.new_referral_code();
create unique index time_requests_referral_code_idx on public.time_requests (referral_code);
alter table public.signups add column referral_code text;

drop function public.sign_up(uuid, text, text);
create function public.sign_up(p_group_time_id uuid, p_name text, p_phone text, p_referral text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_capacity integer;
  v_members integer;
  v_status public.signup_status;
  v_code text := nullif(upper(btrim(coalesce(p_referral, ''))), '');
begin
  if v_code is not null and not exists (select 1 from public.time_requests where referral_code = v_code) then
    raise exception 'bad_code';
  end if;

  select g.capacity into v_capacity
    from public.group_times gt join public.groups g on g.id = gt.group_id
   where gt.id = p_group_time_id and gt.active and g.active
     for update of g;
  if not found then raise exception 'not_available'; end if;

  if exists (select 1 from public.signups
              where group_time_id = p_group_time_id and phone = p_phone and status <> 'cancelled') then
    return 'already';
  end if;

  select (select count(*) from public.signups where group_time_id = p_group_time_id and status = 'member')
       + (select count(*) from public.schedule_slots where group_time_id = p_group_time_id and ended_at is null)
    into v_members;
  v_status := case when v_members < v_capacity then 'member' else 'waitlist' end;

  insert into public.signups (group_time_id, name, phone, status, referral_code)
  values (p_group_time_id, btrim(p_name), p_phone, v_status, v_code);
  return v_status::text;
end $$;
revoke execute on function public.sign_up(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.sign_up(uuid, text, text, text) to service_role;
