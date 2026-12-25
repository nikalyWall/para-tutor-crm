set local search_path = tutor_crm, pg_catalog;
do $$
declare
  a uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); i uuid:=gen_random_uuid();
  math jsonb := $profile${"subject":"Математика","bio":"Разберём сложные темы на простых примерах. На первой встрече определим твой уровень и составим план подготовки.","audience":"5–11 классы","experience":"8 лет","format":"Онлайн","place":"https://meet.example.org/algebra","price":120000,"minutes":60,"from":"09:00","to":"20:00","pause":"13:00","resume":"14:00","days":[1,2,3,4,5,6,7],"off":[],"publish":true}$profile$::jsonb;
  ids uuid[] := array[m]; names text[]:=array['София Орлова','Артём Волков','Маша Ким','Даниил Лебедев','Лиза Попова'];
  today date:=(now() at time zone 'Europe/Moscow')::date;
  day timestamptz:=today::timestamp at time zone 'Europe/Moscow';
  t timestamptz:=day+interval '10 hours 20 minutes';
  st uuid; k integer; n integer;
begin
  insert into processed(key) values('initial-v1') on conflict do nothing;
  if not found then return; end if;
  insert into people(id,name,role,contact,slug,info) values
    (a,'Анна Белова','teacher','anna@urok.test','anna',math),
    (m,'Максим Соколов','student','max@urok.test',null,'{}'),
    (i,'Илья Миронов','teacher','ilya@urok.test','ilya',math || '{"subject":"Физика"}'::jsonb);
  insert into profiles values ('anna',a),('max',m),('ilya',i);
  insert into roster(teacher,student,homework,notes) values
   (a,m,'Решить уравнения № 12–16. Записать ход решения.','Больше времени на квадратные уравнения.'),
   (i,m,'Повторить законы Ньютона','');
  insert into demo_clock values(1,t);
  for k in 1..5 loop
    insert into people(name,role,contact) values (names[k],'student','demo'||k||'@urok.test') returning id into st;
    ids:=array_append(ids,st);
    if k<=3 then insert into roster(teacher,student) values(a,st); end if;
  end loop;
  insert into lessons(teacher,student,subject,place,begins,ends,minutes,rate,status,reply,expires,fact,source)
  select a,ids[p],math->>'subject',math->>'place',day+h*interval '1 hour',day+(h+1)*interval '1 hour',
  60,120000,case when h>=24 then 'request' else 'planned' end,
  case when h=14 or h>=24 then 'waiting' else 'yes' end,
  case when h>=24 then t+interval '30 minutes' end,0,
  case when h>=24 then jsonb_build_object('source','Сайт','utm_source','vk','goal',case when p=5 then 'Подготовка к ОГЭ' else 'Разобраться с геометрией' end) end
  from (values (2,9),(1,11),(3,14),(4,16),(2,18),(5,40),(6,60)) as d(p,h);
  for k in 1..7 loop
    for n in 0..(k%4) loop
      insert into lessons(teacher,student,subject,place,begins,ends,minutes,rate,status,reply,fact)
      values(a,ids[2+(k+n)%3],math->>'subject',math->>'place',day+(-k*24+9+n)*interval '1 hour',day+(-k*24+10+n)*interval '1 hour',60,120000,'done','yes',60);
    end loop;
  end loop;
  for k in 2..4 loop
    insert into payments(id,teacher,student,amount,paid)
    select gen_random_uuid(),a,ids[k],sum(cost)::int-case when k=3 then 240000 else 0 end,today from lessons where student=ids[k];
  end loop;
end$$;
