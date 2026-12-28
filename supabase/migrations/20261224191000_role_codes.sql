set local search_path=para_samples,pg_catalog;
create sequence profile_number as bigint minvalue 100000 no cycle;
grant usage on sequence profile_number to para_sample_app;
create function para_samples.new_number() returns text language sql volatile set search_path=pg_catalog as $$
 select upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))||nextval('para_samples.profile_number')::text
$$;
revoke all on function new_number() from public,anon,authenticated,service_role;
grant execute on function new_number() to para_sample_app;
alter table people add column profile_code text not null default new_number() unique;
alter table roster add column parent_code text unique;
create table join_requests(
 space_id uuid not null default nullif(current_setting('para.space',true),'')::uuid references spaces on delete cascade,
 person uuid not null references people on delete cascade,
 role text not null check(role in ('student','parent')),
 handle text primary key, match_number text not null, approved boolean,
 expires timestamptz not null default now()+interval '15 minutes',
 unique(space_id,match_number)
);
alter table join_requests enable row level security;
create policy isolate on join_requests to para_sample_app using (space_id=nullif(current_setting('para.space',true),'')::uuid) with check (space_id=nullif(current_setting('para.space',true),'')::uuid);
revoke all on join_requests from public,anon,authenticated,service_role;
grant select,insert,delete,update(approved) on join_requests to para_sample_app;
create function para_samples.find_classroom(code text) returns uuid language sql stable security definer set search_path=pg_catalog,para_samples,pg_temp as $$
 select p.space_id from people p join spaces s on p.space_id=s.id and not s.revoked
 join roster r on r.student=p.id and r.teacher=s.teacher and r.space_id=s.id
 where p.profile_code=code and p.role='student'
 and exists(select from tokens t where t.space_id=s.id and t.person=s.teacher and t.purpose='account:login:teacher' and t.until_ts>now())
$$;
revoke all on function find_classroom(text) from public,anon,authenticated,service_role;
grant execute on function find_classroom(text) to para_sample_app;
create function para_samples.clear_parent_number() returns trigger language plpgsql set search_path=pg_catalog,para_samples,pg_temp as $$
begin
 if old.purpose='account:login:parent' then
 update roster set parent_code=null where space_id=old.space_id and student=old.person;
 delete from join_requests where space_id=old.space_id and person=old.person and role='parent';
 end if;
 return old;
end $$;
revoke all on function clear_parent_number() from public,anon,authenticated,service_role;
create trigger clear_parent_number after delete on tokens for each row when (old.purpose='account:login:parent') execute function clear_parent_number();
alter table para_samples.roster add column family_progress text not null default '' check(length(family_progress)<=1000), add column progress_at timestamptz;
