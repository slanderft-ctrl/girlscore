-- Checks the booking rules on a plain local Postgres (not Supabase).
-- Run from the repo root: psql -q < supabase/tests/rules_test.sql
-- It drops and recreates a database called bt, stubbing Supabase's auth schema.
\set ON_ERROR_STOP 1
drop database if exists bt; create database bt; \c bt
do $$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, phone text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
\i supabase/migrations/0001_init.sql
\i supabase/migrations/0003_hardening.sql
\i supabase/migrations/0004_simple_signup.sql
\i supabase/migrations/0005_referral.sql
\i supabase/migrations/0006_lock_down_api.sql
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
\i supabase/seed.sql
\echo '--- sessions generated'
select count(*) from sessions;
insert into auth.users values ('00000000-0000-0000-0000-000000000001',null,'4790000001','{"full_name":"Owner"}'),
 ('00000000-0000-0000-0000-000000000002',null,'4790000002','{"full_name":"Kari"}'),
 ('00000000-0000-0000-0000-000000000003',null,'4790000003','{}');
update profiles set is_admin=true where phone='4790000001';
-- an imminent Tuesday-slot class (inside the 12h cutoff) and a small second group
insert into sessions (group_id, group_time_id, starts_at, ends_at, capacity)
 select group_id, id, now()+interval '2 hours', now()+interval '3 hours', 10 from group_times where weekday=2;
insert into groups (id,name,capacity) values ('30000000-0000-0000-0000-000000000001','Gruppe 2',1);
insert into group_times (id, group_id, weekday, start_time, end_time) values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',5,'10:00','11:00');
select generate_sessions() > 0 as gruppe2_generated;

set role authenticated; set test.uid='00000000-0000-0000-0000-000000000002';
select add_slot((select id from group_times where weekday=2));
select status, count(*) from attendance group by 1;   -- no_pass (no pass yet)
reset role;
insert into payments (id, client_id, pass_type_id, provider, provider_ref, amount_minor, currency)
 select '20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002', id,'vipps','r1',price_minor,currency from pass_types where visits=5;
select fulfil_payment('20000000-0000-0000-0000-000000000001') is not null as paid;
select status, count(*) from attendance group by 1;   -- coming
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000002';
-- Kari: not coming next regular (future) class, more than 12h away
select set_coming((select a.session_id from attendance a join sessions s on s.id=a.session_id where s.starts_at > now()+interval '1 day' order by s.starts_at limit 1), false) as absent_result;
-- Kari: add Gruppe 2 Friday too (group capacity 1)
select add_slot('40000000-0000-0000-0000-000000000001');
set test.uid='00000000-0000-0000-0000-000000000003';
do $$ begin perform add_slot('40000000-0000-0000-0000-000000000001'); exception when others then raise notice 'ola gruppe2 slot -> %', sqlerrm; end $$;
do $$ begin perform book_single((select id from sessions where group_time_id is not null and starts_at > now()+interval '1 day' order by starts_at limit 1)); exception when others then raise notice 'ola single w/o pass -> %', sqlerrm; end $$;
do $$ begin perform lock_due_sessions(); exception when others then raise notice 'client lock -> %', sqlerrm; end $$;
reset role;
\echo '--- lock imminent class'
select lock_due_sessions() as locked;
select visits_left, first_class_at is not null as started, round(extract(epoch from expires_at-first_class_at)/86400) as days from client_passes;
select s.locked_at is not null as locked, a.status, a.counted_at is not null as counted from attendance a join sessions s on s.id=a.session_id where s.starts_at < now()+interval '12 hours';
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000002';
select set_coming((select a.session_id from attendance a join sessions s on s.id=a.session_id where a.counted_at is not null order by s.starts_at limit 1), false) as late_absent;
-- pause next 3 weeks
select add_pause(current_date, current_date+21);
select count(*) filter (where status='absent') as absent_after_pause from attendance;
reset role;
\echo '--- owner cancels the imminent class -> refund'
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001';
select cancel_session((select a.session_id from attendance a join sessions s on s.id=a.session_id where a.counted_at is not null order by s.starts_at limit 1));
select visits_left, first_class_at is null as reset_start from client_passes;
-- owner books Ola single after giving drop-in
reset role;
insert into payments (id, client_id, pass_type_id, provider, amount_minor, currency)
 select '20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003', id,'manual',0,'NOK' from pass_types where visits=1;
select fulfil_payment('20000000-0000-0000-0000-000000000002') is not null;
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000003';
select book_single((select id from sessions where group_time_id = (select id from group_times where weekday=2) and starts_at > now()+interval '1 day' order by starts_at limit 1));
do $$ begin perform book_single((select id from sessions where group_time_id='40000000-0000-0000-0000-000000000001' order by starts_at offset 4 limit 1)); exception when others then raise notice 'ola single full gruppe2 -> %', sqlerrm; end $$;
select count(*) as ola_sees_rows from attendance;
select * from session_spots where taken > 0 order by taken desc limit 3;
reset role;
\echo '--- remove pause, remove slot'
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000002';
select remove_pause((select id from pauses));
select status, count(*) from attendance where client_id='00000000-0000-0000-0000-000000000002' group by 1 order by 1;
select remove_slot('40000000-0000-0000-0000-000000000001');
select count(*) as kari_rows_after_remove from attendance where client_id='00000000-0000-0000-0000-000000000002';
reset role;
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000003';
select update_my_profile('Ola', '');
select full_name, email is null as no_email from profiles;
do $$ begin perform cancel_session((select id from sessions limit 1)); exception when others then raise notice 'client cancel -> %', sqlerrm; end $$;
do $$ begin perform set_coming((select id from sessions limit 1), false, '00000000-0000-0000-0000-000000000002'); exception when others then raise notice 'act for other -> %', sqlerrm; end $$;
reset role;

-- Hardening: signed-out users can't call actions or helpers; clients can't call helpers.
set role anon;
do $$ begin perform add_slot('40000000-0000-0000-0000-000000000001'); exception when others then raise notice 'anon add_slot -> %', sqlerrm; end $$;
do $$ begin perform usable_pass('00000000-0000-0000-0000-000000000002', now()); exception when others then raise notice 'anon usable_pass -> %', sqlerrm; end $$;
select count(*) as anon_sees_sessions from sessions;
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000002';
do $$ begin perform usable_pass('00000000-0000-0000-0000-000000000002', now()); exception when others then raise notice 'client usable_pass -> %', sqlerrm; end $$;
select add_slot('40000000-0000-0000-0000-000000000001');
reset role;

-- Public sign-up (migration 0004): gruppe 2 has capacity 1 and one existing slot-holder (Kari, if any).
\echo '--- sign_up'
delete from schedule_slots where group_time_id='40000000-0000-0000-0000-000000000001';
select sign_up('40000000-0000-0000-0000-000000000001','Anna','4791111111') as first_is_member;
select sign_up('40000000-0000-0000-0000-000000000001','Anna','4791111111') as duplicate_is_already;
select sign_up('40000000-0000-0000-0000-000000000001','Bjorn','4792222222') as over_capacity_is_waitlist;
select group_name_ok, members, waitlist from (select name as group_name_ok, members, waitlist from week_slots where group_time_id='40000000-0000-0000-0000-000000000001') x;
set role anon;
do $$ begin perform sign_up('40000000-0000-0000-0000-000000000001','X','4793333333'); exception when others then raise notice 'anon sign_up -> %', sqlerrm; end $$;
select count(*) as anon_sees_week_slots from week_slots;
do $$ begin perform 1 from signups; exception when others then raise notice 'anon signups -> %', sqlerrm; end $$;
select count(*) as anon_signups_rows from signups;
reset role;

-- Referral codes
\echo '--- referral'
insert into time_requests (weekday, start_time, name, phone, friends) values (3,'18:00','Mia','4794444444','Eva, Per');
select length(referral_code) as code_len from time_requests;
select sign_up('40000000-0000-0000-0000-000000000001','Eva','4795555555', lower((select referral_code from time_requests))) as with_code;
select count(*) as referred from signups where referral_code = (select referral_code from time_requests);
do $$ begin perform sign_up('40000000-0000-0000-0000-000000000001','Per','4796666666','NOPE12'); exception when others then raise notice 'bad code -> %', sqlerrm; end $$;
