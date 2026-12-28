alter role tutor_crm_runtime nologin password null;
create extension if not exists btree_gist with schema extensions;
set local search_path=tutor_crm,extensions,pg_catalog;
alter table tutor_crm.lessons add constraint lessons_time_exclusion exclude using gist (teacher with =,tstzrange(begins,ends,'[)') with &&) where(status in ('request','planned','done','absent'));
alter table tutor_crm.lessons drop constraint lessons_teacher_range_tstzrange_excl;
drop type tutor_crm.teacher_range restrict;
