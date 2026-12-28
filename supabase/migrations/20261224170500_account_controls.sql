set local search_path=para_samples,pg_catalog;
create table challenges(
 space_id uuid not null default nullif(current_setting('para.space',true),'')::uuid references spaces,
 handle text primary key, proof text not null, source text not null references tokens(digest) on delete cascade,
 attempts smallint not null default 0, expires timestamptz not null default now()+interval '10 minutes'
);
create index challenge_source on challenges(source);
create table activity(
 space_id uuid not null default nullif(current_setting('para.space',true),'')::uuid references spaces,
 at timestamptz not null default clock_timestamp(), event text not null check(length(event)<=48),
 actor text not null check(actor in ('teacher','student','parent','guest','system')), subject uuid
);
create index activity_recent on activity(space_id,at desc);
alter table challenges enable row level security;
alter table activity enable row level security;
create policy isolate on challenges to para_sample_app using (space_id=nullif(current_setting('para.space',true),'')::uuid) with check (space_id=nullif(current_setting('para.space',true),'')::uuid);
create policy isolate on activity to para_sample_app using (space_id=nullif(current_setting('para.space',true),'')::uuid) with check (space_id=nullif(current_setting('para.space',true),'')::uuid);
revoke all on challenges,activity from public,anon,authenticated,service_role;
grant select,insert,delete,update(attempts) on challenges to para_sample_app;
grant select,insert on activity to para_sample_app;
create index account_token_lookup on tokens(space_id,person,purpose);
