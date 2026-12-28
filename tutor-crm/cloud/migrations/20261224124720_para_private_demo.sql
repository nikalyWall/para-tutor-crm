-- One isolated deployment. Refuse to overwrite any existing schema or role.
create schema tutor_crm;
revoke all on schema tutor_crm from public, anon, authenticated, service_role;
create role tutor_crm_runtime nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
alter role tutor_crm_runtime set search_path = tutor_crm, pg_catalog;
grant usage on schema tutor_crm to tutor_crm_runtime;
set local search_path = tutor_crm, pg_catalog;
-- A singleton UUID range provides an equality check without shared extensions.
create type teacher_range as range(subtype = uuid);
create table if not exists people (
 id uuid primary key default gen_random_uuid(), role text not null check(role in ('teacher','student')),
 name text not null, contact text not null default '', slug text unique, info jsonb not null default '{}',
 prefs jsonb not null default '{}', chat text unique, zone text not null default 'Europe/Moscow'
);
create table if not exists roster (
 teacher uuid references people, student uuid references people, price integer check(price>0),
 homework text not null default '', notes text not null default '', primary key(teacher,student)
);
create table if not exists lessons (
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
 exclude using gist (teacher_range(teacher,teacher,'[]') with &&,tstzrange(begins,ends,'[)') with &&) where(status in ('request','planned','done','absent'))
);
create index if not exists student_time on lessons(student,begins);
create table if not exists payments (
 id uuid primary key, teacher uuid not null, student uuid not null, amount int not null check(amount>0), paid date not null,
 created timestamptz default now(), foreign key(teacher,student) references roster
);
create table if not exists changes (
 id bigint generated always as identity primary key, lesson uuid references lessons, actor uuid references people,
 old_fact int, new_fact int, reason text not null, at timestamptz not null
);
create table if not exists notices (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references people, lesson uuid references lessons,
 version int, kind text not null, body text not null, buttons jsonb not null default '[]', due timestamptz not null,
 delivery text default 'pending', attempts int default 0, journal jsonb default '[]', unique(lesson,version,kind,recipient)
);
create index if not exists due_pending on notices(due) where delivery='pending';
create table if not exists tokens (
 digest text primary key, purpose text not null, person uuid references people, lesson uuid references lessons, until_ts timestamptz not null
);
create table if not exists processed (key text primary key, result jsonb, created timestamptz default now());
create table if not exists limits (key text primary key, hits int default 1);
create table if not exists demo_clock (id int primary key check(id=1), stamp timestamptz);

create table profiles (alias text primary key, person uuid unique not null references people);
create index roster_student_idx on roster(student);
create index payment_student_idx on payments(student);
create index payment_teacher_idx on payments(teacher);
create index notice_lesson_idx on notices(lesson);
create index notice_recipient_idx on notices(recipient);
create index change_lesson_idx on changes(lesson);
create index change_actor_idx on changes(actor);
create index tokens_owner_idx on tokens(person);
create index tokens_lesson_idx on tokens(lesson);
revoke all on all tables in schema tutor_crm from public, anon, authenticated, service_role;
revoke all on all sequences in schema tutor_crm from public, anon, authenticated, service_role;
grant usage on all sequences in schema tutor_crm to tutor_crm_runtime;
do $$ declare t text;
begin
 foreach t in array array['people','roster','lessons','payments','changes','notices','tokens','processed','limits','demo_clock','profiles']
 loop
 execute format('alter table tutor_crm.%I enable row level security',t);
 execute format('create policy crm_service on tutor_crm.%I to tutor_crm_runtime using (current_user = %L) with check (current_user = %L)',t,'tutor_crm_runtime','tutor_crm_runtime');
 end loop;
end $$;
grant select on all tables in schema tutor_crm to tutor_crm_runtime;
grant insert,update on people,roster,lessons,limits,demo_clock to tutor_crm_runtime;
grant insert on changes,payments,processed to tutor_crm_runtime;
grant insert,delete on tokens to tutor_crm_runtime;
grant insert,update,delete on notices to tutor_crm_runtime;
