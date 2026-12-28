set local search_path=para_samples,pg_catalog;
alter table roster add column family_hash text unique;
create table family_chat (
 space_id uuid not null default nullif(current_setting('para.space',true),'')::uuid references spaces,
 message uuid not null, teacher uuid not null, student uuid not null,
 sender text not null check(sender in ('teacher','parent')),
 body text not null check(length(body) between 1 and 1500),
 sent timestamptz not null default now(), seen boolean not null default false,
 primary key(space_id,message), foreign key(teacher,student) references roster
);
create index family_thread on family_chat(space_id,student,sent);
alter table family_chat enable row level security;
create policy isolate on family_chat to para_sample_app
 using (space_id=nullif(current_setting('para.space',true),'')::uuid)
 with check (space_id=nullif(current_setting('para.space',true),'')::uuid);
revoke all on family_chat from public,anon,authenticated,service_role;
grant select,insert,update(seen) on family_chat to para_sample_app;
