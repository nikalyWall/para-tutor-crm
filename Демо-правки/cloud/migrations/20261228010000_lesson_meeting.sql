-- Apply before deploying the matching version of the demo API.
alter table tutor_crm.lessons
  add column if not exists meeting text check (meeting in ('online','in_person'));
alter table if exists para_samples.lessons
  add column if not exists meeting text check (meeting in ('online','in_person'));
