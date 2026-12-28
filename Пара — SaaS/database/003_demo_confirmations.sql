-- No implied acceptance for old workspaces. Do not copy this local log to production.
create table demo_confirmations (
  id bigint generated always as identity primary key,
  teacher uuid not null references workspaces(teacher) on delete cascade,
  document text not null check (document in ('terms','registration','publication','booking')),
  edition text not null,
  action text not null default 'accepted' check (action in ('accepted','withdrawn')),
  recorded_at timestamptz not null default now(),
  revision integer,
  lesson uuid references lessons(id) on delete cascade,
  check ((document = 'booking') = (lesson is not null)),
  check (action = 'accepted' or document = 'publication')
);
create index demo_confirmations_teacher on demo_confirmations (teacher,recorded_at);
