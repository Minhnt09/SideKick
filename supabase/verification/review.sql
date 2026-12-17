begin;
do $$
declare u uuid:=gen_random_uuid(); k text; ts text:=to_char(timezone('Asia/Ho_Chi_Minh',now()),'YYYY-MM-DD"T"HH24:MI:SS');
 first_id uuid;
begin
 insert into auth.users(id) values(u);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);
 k:=public.capture_exchange(public.capture_start('AUTO'),'AUTO');
 assert public.capture_verify(k,'AUTO');
 assert not public.capture_event('bad',k,'MB','-5000',ts,'-');
 assert public.capture_event(repeat('A',64),k,'MB Bank','-5000',ts,'-','highlands');
 assert public.capture_list()#>>'{items,0,label}'='Highlands Coffee';
 select id into strict first_id from private.capture_inbox where owner=u;
 update private.capture_inbox set received=now()-interval '31 days' where id=first_id;
 assert public.capture_event(repeat('a',64),k,'MB Bank','-5000',ts,'-');
 assert not public.capture_event(repeat('a',64),k,'MB Bank','-6000',ts,'-');
 assert public.capture_event(repeat('b',64),k,'MB Bank','-5000',ts,'-');
 assert jsonb_array_length(public.capture_list()->'items')=2;
 assert (public.capture_list()#>>'{items,0,similar}')::boolean;
 assert not exists(select from public.expenses where user_id=u);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid())::text,true);
 assert public.capture_list()->'items'='[]'::jsonb;
 assert not public.capture_decide(first_id,'skip','{}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);
 assert public.capture_decide(first_id,'skip','{}');
 assert not public.capture_decide(first_id,'save','{"text":"Test","group":"food"}');
 assert exists(select from jsonb_array_elements(public.capture_list()->'items') x where x->>'id'=first_id::text and x->>'state'='skip');
 assert public.capture_event(repeat('c',64),k,'MB Bank','+5000',ts,'-');
 assert public.capture_event(repeat('d',64),k,'MB Bank','+5000',ts,'-');
 select id into first_id from private.capture_inbox where owner=u and event_key=repeat('c',64);
 assert public.capture_decide(first_id,'save','{"text":"Test","group":"other"}');
 select id into first_id from private.capture_inbox where owner=u and event_key=repeat('d',64);
 begin
   perform public.capture_decide(first_id,'save','{"text":"Test","group":"other"}');
   raise exception 'expected confirmation';
 exception when raise_exception then
   assert sqlerrm='confirm_duplicate';
 end;
 assert public.capture_decide(first_id,'save','{"text":"Test","group":"other","confirmed":true}');
 assert (select count(*)=2 from public.incomes where user_id=u);
 assert public.capture_pair('AUTO',true)='revoked';
 assert not public.capture_event(repeat('b',64),k,'MB Bank','-5000',ts,'-');
end $$;
rollback;
