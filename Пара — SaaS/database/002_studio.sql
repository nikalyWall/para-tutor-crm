create table workspaces (
  teacher uuid primary key references people(id),
  email text unique not null,
  password_hash text not null,
  plan text not null check (plan in ('site','crm','full')),
  requested_plan text check (requested_plan in ('site','crm','full')),
  draft jsonb not null,
  revision int not null default 1,
  published jsonb,
  published_revision int,
  published_at timestamptz,
  created_at timestamptz default now(),
  changed_at timestamptz default now()
);
create table site_addresses (
  slug text primary key,
  teacher uuid not null references workspaces(teacher),
  reserved_at timestamptz not null default now()
);
create table releases (
  teacher uuid not null references workspaces(teacher),
  revision integer not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  primary key (teacher,revision)
);
create table portraits (
  id uuid primary key default gen_random_uuid(),
  teacher uuid not null references workspaces(teacher),
  data bytea not null check(octet_length(data) <= 1500000),
  uploaded timestamptz not null default now()
);
create index portraits_by_teacher on portraits(teacher);
create table plan_history (
  id bigint generated always as identity primary key,
  teacher uuid not null references workspaces(teacher),
  previous text, target text not null,
  via text not null check(via in ('signup','pilot','request','operator','cancel')),
  at timestamptz not null default now()
);
create index plan_history_by_teacher on plan_history (teacher, at desc);
-- Each learner belongs to one workspace. A tutor never gains access to
-- another tutor's record by typing the same phone number or email.
create unique index private_roster on roster(student);
create table access_keys (
  key_hash text primary key,
  teacher uuid not null, student uuid not null,
  role text not null check(role in ('student','parent')),
  kind text not null check(kind in ('invite','session')),
  expires timestamptz not null,
  created_at timestamptz not null default now(),
  foreign key(teacher,student) references roster(teacher,student) on delete cascade
);
create index portal_access on access_keys(teacher,student,role);
create table conversations (
  id bigint generated always as identity primary key,
  teacher uuid not null, student uuid not null,
  sender text not null check(sender in ('teacher','student','parent')),
  body text not null check(char_length(body) between 1 and 1500),
  created_at timestamptz not null default now(),
  foreign key(teacher,student) references roster(teacher,student) on delete cascade
);
create index family_threads on conversations (teacher,student,id);
create index notices_inbox on notices (recipient,due desc);
create index tokens_expiration on tokens(until_ts);
alter table limits add column created_at timestamptz default now();
create index expirations on limits (created_at);
create index telegram_tokens on tokens(person,purpose);
create index pending_requests on lessons(teacher,expires) where status='request';
