-- Separate, private training data. No changes to existing company tables.
create schema para_samples;
create role para_sample_app nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant para_sample_app to postgres with inherit false, set true;
revoke all on schema para_samples from public, anon, authenticated, service_role;
grant usage on schema para_samples to para_sample_app;
set local search_path = para_samples, extensions, pg_catalog;
create table spaces (
 id uuid primary key, full_hash text unique not null, site_hash text unique not null, owner_hash text unique not null,
 teacher uuid not null, student uuid not null, created timestamptz not null default now(), revoked boolean not null default false
);
create table people (
 id uuid primary key default gen_random_uuid(), role text not null check(role in ('teacher','student')),
 name text not null, contact text not null default '', slug text, info jsonb not null default '{}',
 prefs jsonb not null default '{}', chat text unique, zone text not null default 'Europe/Moscow'
);
create table roster (
 teacher uuid references people, student uuid references people, price integer check(price>0),
 homework text not null default '', notes text not null default '', primary key(teacher,student)
);
create table lessons (
 id uuid primary key default gen_random_uuid(), teacher uuid not null references people, student uuid not null references people,
 subject text not null, place text not null, begins timestamptz not null, ends timestamptz not null,
 minutes integer not null check(minutes between 5 and 480), rate integer not null check(rate>0),
 status text not null check(status in ('request','planned','done','absent','cancel','expired','declined')),
 reply text not null default 'waiting', proposal timestamptz, proposer uuid references people, expires timestamptz,
 reason text not null default '', source jsonb, series uuid, version int not null default 1,
 fact int not null default 0 check(fact between 0 and 720),
 cost integer generated always as (((rate::bigint*fact+30)/60)::integer) stored,
 created timestamptz not null default now(), check(ends=begins+minutes*interval '1 minute'),
 check((status='done')=(fact>0)), check(status <> 'request' or expires is not null),
 exclude using gist (teacher with =,tstzrange(begins,ends,'[)') with &&) where(status in ('request','planned','done','absent'))
);
create index student_time on lessons(student,begins);
create table payments (
 id uuid not null, teacher uuid not null, student uuid not null, amount int not null check(amount>0), paid date not null,
 created timestamptz default now(), foreign key(teacher,student) references roster
);
create table changes (
 id bigint generated always as identity primary key, lesson uuid references lessons, actor uuid references people,
 old_fact int, new_fact int, reason text not null, at timestamptz not null
);
create table notices (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references people, lesson uuid references lessons,
 version int, kind text not null, body text not null, buttons jsonb not null default '[]', due timestamptz not null,
 delivery text default 'pending', attempts int default 0, journal jsonb default '[]', unique(lesson,version,kind,recipient)
);
create index due_pending on notices(due) where delivery='pending';
create table tokens (
 digest text primary key, purpose text not null, person uuid references people, lesson uuid references lessons, until_ts timestamptz not null
);
create table processed (key text, result jsonb, created timestamptz default now());
create table limits (key text, hits int default 1);
create table demo_clock (id int check(id=1), stamp timestamptz);
alter table spaces enable row level security;
create policy single_space on spaces to para_sample_app
 using (id=nullif(current_setting('para.space',true),'')::uuid)
 with check (id=nullif(current_setting('para.space',true),'')::uuid);
do $$ declare t text;
begin
 foreach t in array array['people','roster','lessons','payments','changes','notices','tokens','processed','limits','demo_clock']
 loop
  execute format('alter table para_samples.%I add column space_id uuid not null default nullif(current_setting(''para.space'',true),'''')::uuid references para_samples.spaces',t);
  execute format('create index on para_samples.%I (space_id)',t);
  execute format('alter table para_samples.%I enable row level security',t);
  execute format('create policy isolate on para_samples.%I to para_sample_app using (space_id=nullif(current_setting(''para.space'',true),'''')::uuid) with check (space_id=nullif(current_setting(''para.space'',true),'''')::uuid)',t);
 end loop;
end $$;
alter table processed add primary key(space_id,key);
alter table limits add primary key(space_id,key);
alter table payments add primary key(space_id,id);
alter table demo_clock add primary key(space_id,id);
create unique index local_slug on people(space_id,slug);
revoke all on all tables in schema para_samples from public, anon, authenticated, service_role;
revoke all on all sequences in schema para_samples from public, anon, authenticated, service_role;
grant select on all tables in schema para_samples to para_sample_app;
grant insert on spaces,changes,payments,processed to para_sample_app;
grant update(revoked) on spaces to para_sample_app;
grant insert,update on people,roster,lessons,limits,demo_clock to para_sample_app;
grant insert,delete on tokens to para_sample_app;
grant insert,update,delete on notices to para_sample_app;
grant usage on all sequences in schema para_samples to para_sample_app;
