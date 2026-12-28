create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;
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
 exclude using gist (teacher with =,tstzrange(begins,ends,'[)') with &&) where(status in ('request','planned','done','absent'))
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
do $$ declare t text;
begin
 foreach t in array array['people','roster','lessons','payments','changes','notices','tokens','processed','limits','demo_clock']
 loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public, anon, authenticated',t);
 end loop;
end $$;
grant select(id,teacher,student,subject,place,begins,ends,minutes,rate,status,reply,proposal,proposer,expires,reason,version,fact,cost) on lessons to authenticated;
grant select on payments to authenticated;
grant select on roster to authenticated;
grant select(id,name,role,zone) on people to authenticated;
drop policy if exists own_lessons on lessons;
create policy own_lessons on lessons for select to authenticated using ((select auth.uid()) in (teacher,student));
drop policy if exists own_payments on payments;
create policy own_payments on payments for select to authenticated using ((select auth.uid()) in (teacher,student));
drop policy if exists teacher_only on roster;
create policy teacher_only on roster for select to authenticated using ((select auth.uid())=teacher);
drop policy if exists self on people;
create policy self on people for select to authenticated using ((select auth.uid())=id);
