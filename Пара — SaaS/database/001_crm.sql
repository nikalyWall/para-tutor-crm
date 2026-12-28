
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

alter table lessons add column if not exists meeting text check (meeting in ('online','in_person'));
create table if not exists window_alerts (
 teacher uuid not null,
 student uuid not null,
 available text[] not null,
 horizon timestamptz not null,
 primary key (teacher,student),
 foreign key(teacher,student) references roster(teacher,student) on delete cascade
);
