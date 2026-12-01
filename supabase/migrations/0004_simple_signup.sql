-- Simple public page: people sign up for a group (or its waiting list) with a
-- name and phone number, and ask for a time that has no group yet. No login.
-- Run after 0001. The owner handles the lists from /admin/signups.

create type public.signup_status as enum ('member', 'waitlist', 'cancelled');

create table public.signups (
  id uuid primary key default gen_random_uuid(),
  group_time_id uuid not null references public.group_times (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{8,15}$'), -- digits with country code, e.g. 4791234567
  status public.signup_status not null,
  created_at timestamptz not null default now()
);
create unique index signups_one_per_phone_idx on public.signups (group_time_id, phone)
  where status <> 'cancelled';

create table public.time_requests (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = Monday
  start_time time not null,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{8,15}$'),
  friends text check (char_length(friends) <= 300),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.signups enable row level security;
alter table public.time_requests enable row level security;
create policy "admin" on public.signups for all using (public.is_admin()) with check (public.is_admin());
create policy "admin" on public.time_requests for all using (public.is_admin()) with check (public.is_admin());

-- Adds someone to a group time, or to its waiting list when it is full.
-- Called only by the server (service role). Returns member, waitlist or already.
create function public.sign_up(p_group_time_id uuid, p_name text, p_phone text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_capacity integer;
  v_members integer;
  v_status public.signup_status;
begin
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

  insert into public.signups (group_time_id, name, phone, status)
  values (p_group_time_id, btrim(p_name), p_phone, v_status);
  return v_status::text;
end $$;
revoke execute on function public.sign_up(uuid, text, text) from public, anon, authenticated;
grant execute on function public.sign_up(uuid, text, text) to service_role;

-- What the public page shows: every weekly group time with its spots.
-- No names or phone numbers are exposed.
create view public.week_slots with (security_invoker = false) as
  select gt.id as group_time_id, g.id as group_id, g.name, g.location,
         gt.weekday, gt.start_time, gt.end_time, g.capacity,
         ((select count(*) from public.signups s where s.group_time_id = gt.id and s.status = 'member')
        + (select count(*) from public.schedule_slots sl where sl.group_time_id = gt.id and sl.ended_at is null))::int as members,
         (select count(*) from public.signups s where s.group_time_id = gt.id and s.status = 'waitlist')::int as waitlist
    from public.group_times gt
    join public.groups g on g.id = gt.group_id
   where gt.active and g.active;
grant select on public.week_slots to anon, authenticated;
