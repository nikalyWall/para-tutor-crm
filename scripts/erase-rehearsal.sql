-- Only in a disposable restore. Require a closed workspace.
do $$
declare target uuid:=current_setting('para.erase')::uuid; t text;
begin
 if current_database() !~ '^para_check_[0-9a-f]{16}$' then raise exception 'test clone required'; end if;
 perform 1 from para_samples.spaces where id=target and revoked for update;
 if not found then raise exception 'not a closed sample'; end if;
 foreach t in array array['activity','challenges','tokens','family_chat','changes','notices','payments','lessons','roster','people','processed','limits','demo_clock']
 loop
 execute format('delete from para_samples.%I where space_id=$1',t) using target;
 end loop;
 delete from para_samples.spaces where id=target;
end $$;
