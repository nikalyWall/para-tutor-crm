grant tutor_crm_runtime to postgres with inherit false, set true;
grant usage on schema extensions to tutor_crm_runtime;
create table tutor_crm.access_gate (
 id int primary key check (id=1),
 hash text not null
);
alter table tutor_crm.access_gate enable row level security;
revoke all on tutor_crm.access_gate from public, anon, authenticated, service_role;
grant select on tutor_crm.access_gate to tutor_crm_runtime;
create policy read_gate on tutor_crm.access_gate for select to tutor_crm_runtime using(current_user='tutor_crm_runtime');
