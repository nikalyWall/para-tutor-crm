-- Only the main CRM uses Telegram. Personal demo schemas stay isolated.
create table if not exists public.window_alerts (
 teacher uuid not null,
 student uuid not null,
 available text[] not null,
 horizon timestamptz not null,
 primary key (teacher,student),
 foreign key(teacher,student) references public.roster(teacher,student) on delete cascade
);
alter table public.window_alerts enable row level security;
revoke all on public.window_alerts from public, anon, authenticated;
