-- Older lessons retain their original location. A new lesson snapshots the
-- chosen format, so changing a teacher's profile cannot silently move it.
alter table public.lessons
  add column if not exists meeting text check (meeting in ('online','in_person'));
alter table if exists para_samples.lessons
  add column if not exists meeting text check (meeting in ('online','in_person'));
-- The server projects the address only for confirmed lessons. A direct
-- authenticated read of a row should not include a private meeting location.
revoke select(place) on public.lessons from authenticated;
grant select(meeting) on public.lessons to authenticated;
