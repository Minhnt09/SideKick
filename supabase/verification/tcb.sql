begin;
do $$
declare u uuid:=gen_random_uuid(); k text; old text; n uuid; item uuid; ts text:=to_char(timezone('Asia/Ho_Chi_Minh',now()),'YYYY-MM-DD"T"HH24:MI:SS');
begin
 insert into auth.users(id) values(u);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);
 old:=public.capture_pair('TCB',false);
 k:=public.capture_exchange(public.capture_start('SMART'),'SMART');
 assert public.capture_verify(k,'SMART');
 assert not public.capture_receive(k,'-50000',ts);
 assert not public.capture_tcb(old,'-50000',ts,'highlands');
 assert not public.capture_tcb(k,'-50000','2026-02-31T10:00:00','highlands');
 assert public.capture_tcb(k,'-50000',ts,'HIGHLANDS');
 assert public.capture_tcb(k,'-50000',ts,'HIGHLANDS');
 assert public.capture_receive(old,'-50000',ts);
 assert public.capture_list()#>>'{items,0,reason}'='suggested';
 assert not exists(select from public.expenses where user_id=u);
 select id into item from private.capture_inbox where owner=u;
 assert public.capture_decide(item,'save','{"text":"Coffee","group":"food"}');
 assert not public.capture_decide(item,'save','{"text":"Coffee","group":"food"}');
 assert (select count(*)=1 from public.expenses where user_id=u and amount=50000);
 assert public.capture_decide(item,'undo','{}');
 assert not public.capture_decide(item,'undo','{}');
 assert public.capture_tcb(k,'-50000',ts,'highlands');
 assert public.capture_tcb(k,'-65000',ts,'internal');
 assert public.capture_tcb(k,'-66000',ts,'unknown');
 assert public.capture_tcb(k,'+70000',ts,'unknown');
 assert public.capture_tcb(k,'-70000',ts,'grabfood');
 assert not exists(select from public.expenses where user_id=u);
 assert (select count(*)=2 from private.capture_inbox where owner=u and smart_reason='internal');
 assert public.capture_tcb(k,'-90000',ts,'grabcar');
 assert public.capture_tcb(k,'-90000',to_char(ts::timestamp+interval '1 second','YYYY-MM-DD"T"HH24:MI:SS'),'grabcar');
 assert (select count(*)=1 from private.capture_inbox where owner=u and smart_group='transport' and smart_reason='suggested');
 assert exists(select from private.capture_inbox where owner=u and smart_reason='duplicate');
 insert into public.expenses(user_id,id,created_at,updated_at,rev,date,text,amount,category,created_by)
 select u,'example-'||i,now(),now(),1,current_date,'KFC',10000+i,'fun','manual' from generate_series(1,2) i;
 assert public.capture_tcb(k,'-27000',ts,'kfc');
 assert exists(select from private.capture_inbox where owner=u and movement=-27000 and smart_group='fun');
 assert public.capture_pair('SMART',true)='revoked';
 assert not public.capture_tcb(k,'-39000',ts,'kfc');
 assert public.capture_receive(old,'-39000',ts);
end $$;

-- Synthetic device events, no real bank data. Advance queue timestamps instead of sleeping.
do $$
declare u uuid:=gen_random_uuid(); t text; m text; item uuid;
 ts text:=to_char(timezone('Asia/Ho_Chi_Minh',now()),'YYYY-MM-DD"T"HH24:MI:SS');
begin
 insert into auth.users(id) values(u);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);
 t:=public.capture_exchange(public.capture_start('SMART'),'SMART');
 m:=public.capture_exchange(public.capture_start('MBSMART'),'MBSMART');
 assert not public.capture_verify(m,'SMART');
 assert public.capture_verify(m,'MBSMART') and public.capture_verify(t,'SMART');
 update private.capture_keys set expires=expires-interval '1 hour' where owner=u;
 assert not public.capture_receive(m,'-50000',ts);
 assert public.capture_tcb(t,'0',ts,'v2:missing');
 assert public.capture_status()#>>'{SMART,outcome}'='missing';
 assert public.capture_status()#>>'{MBSMART,outcome}' is null;
 assert not public.capture_tcb(t,'0',ts,'v2:arbitrary');
 assert not exists(select from private.capture_inbox where owner=u);
 assert public.capture_tcb(t,'-50000',ts,'v2:grabfood');
 assert public.capture_tcb(m,'+50000',ts,'v2:unknown');
 assert public.capture_tcb(t,'+40000',ts,'v2:unknown');
 assert public.capture_tcb(m,'-40000',ts,'v2:evn');
 assert public.capture_tcb(m,'-30000',ts,'v2:grabfood');
 assert public.capture_tcb(m,'-30000',ts,'v2:grabfood');
 assert public.capture_status()#>>'{MBSMART,outcome}'='repeat';
 assert public.capture_tcb(t,'-27000',ts,'v2:grabcar');
 assert public.capture_tcb(t,'-28000',ts,'v2:kfc');

 assert not exists(select from public.expenses where user_id=u);
 insert into public.expenses(user_id,id,created_at,updated_at,rev,date,text,amount,category,created_by)
 values(u,'manual',now(),now(),1,ts::date,'Manual',28000,'food','manual');
 update private.capture_inbox set received=now()-interval '6 minutes' where owner=u;


 assert (select count(*)=1 from private.capture_inbox where owner=u and movement<0 and smart_reason='internal' and state='pending');
 assert (select count(*)=1 from public.expenses where user_id=u);
 assert not exists(select from private.capture_inbox where owner=u and state<>'pending');
 assert not exists(select from cron.job where jobname='sidekick-settle-smart');
 select id into strict item from private.capture_inbox where owner=u and bank='MB' and movement=-30000;
 assert public.capture_decide(item,'save','{"text":"GrabFood","group":"food"}');
 assert public.capture_decide(item,'undo','{}');
 assert public.capture_tcb(m,'-35000',ts,'v2:kfc');
 update private.capture_inbox set received=now()-interval '6 minutes' where owner=u;
 assert public.capture_pair('MBSMART',true)='revoked';

 assert not exists(select from public.expenses where user_id=u and amount in (30000,35000,40000,50000));
end $$;
rollback;
