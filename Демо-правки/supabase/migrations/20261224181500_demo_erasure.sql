-- Registered demo accounts only. No caller-supplied person or workspace.
create function para_samples.erase_self(browser_digest text, login_digest text, expected_role text)
returns boolean language plpgsql security definer set search_path=pg_catalog,para_samples,pg_temp as $$
declare sid uuid:=nullif(current_setting('para.space',true),'')::uuid; who uuid; t text;
begin
 if sid is null or expected_role not in ('teacher','parent','student') then return false; end if;
 select b.person into who from tokens b
 join tokens k on k.space_id=b.space_id and k.person=b.person
 join spaces s on s.id=b.space_id and not s.revoked
 where b.space_id=sid and b.purpose='account:browser:'||expected_role and b.digest=browser_digest and b.until_ts>now()
 and k.purpose='account:login:'||expected_role and k.digest=login_digest and k.until_ts>now()
 and (expected_role<>'teacher' or s.teacher=b.person)
 and exists(select from activity a where a.space_id=sid and a.subject=b.person and a.actor=expected_role and a.event='eraseRequest' and a.at>now()-interval '15 minutes')
 for update of b,k;
 if who is null then return false; end if;
 if expected_role='teacher' then
   foreach t in array array['activity','challenges','tokens','family_chat','changes','notices','payments','lessons','roster','people','processed','limits','demo_clock']
   loop
     execute format('delete from para_samples.%I where space_id=$1',t) using sid;
   end loop;
   delete from spaces where id=sid;
   return true;
 end if;
 delete from family_chat where space_id=sid and student=who;
 if expected_role='parent' then
   delete from tokens where space_id=sid and person=who and purpose like 'account:%:parent';
   delete from activity where space_id=sid and subject=who and actor='parent';
 else
   delete from activity where space_id=sid and subject=who;
   delete from tokens where space_id=sid and (person=who or lesson in(select id from lessons where space_id=sid and student=who));
   delete from changes where space_id=sid and (actor=who or lesson in(select id from lessons where space_id=sid and student=who));
   delete from notices where space_id=sid and (recipient=who or lesson in(select id from lessons where space_id=sid and student=who));
   delete from payments where space_id=sid and student=who;
   delete from lessons where space_id=sid and student=who;
   delete from roster where space_id=sid and student=who;
   delete from processed where space_id=sid and (key like who::text||':%' or strpos(result::text,who::text)>0);
   delete from people where space_id=sid and id=who and role='student';
   update spaces set student=gen_random_uuid() where id=sid and student=who;
 end if;
 insert into activity(space_id,event,actor) values(sid,'erased',expected_role);
 return true;
end $$;
revoke all on function para_samples.erase_self(text,text,text) from public,anon,authenticated,service_role;
grant execute on function para_samples.erase_self(text,text,text) to para_sample_app;
