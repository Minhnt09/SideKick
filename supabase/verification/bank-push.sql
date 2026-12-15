-- Dedicated test database only. pg_net never dispatches a rolled-back request.
begin;
do $$
declare u uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); i uuid; token uuid; d jsonb; n int;
begin
 insert into auth.users(id) values(u);
 insert into auth.sessions(id,user_id) values(sid,u);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',sid)::text,true);
 d:=jsonb_build_object('endpoint','https://fcm.googleapis.com/fcm/send/abc:abc_ABC','keys',jsonb_build_object('p256dh','B'||repeat('a',86),'auth',repeat('b',22)));
 assert public.bank_push_device('enable',d);
 assert public.bank_push_device('status',d);
 assert not has_function_privilege('authenticated','public.bank_push_targets(uuid)','execute');
 assert not has_function_privilege('anon','public.bank_push_device(text,jsonb)','execute');
 perform vault.create_secret(repeat('a',64),'bank_push_hook');
 insert into private.capture_inbox(owner,bank,movement,occurred) values(u,'MB',12345,now()) returning id into i;
 insert into private.capture_inbox(owner,bank,movement,occurred) values(u,'MB',12345,now()) on conflict do nothing;
 select ticket into token from private.push_tickets where item_id=i;
 select count(*) into n from net.http_request_queue where convert_from(body,'utf8')::jsonb=jsonb_build_object('item',token);
 assert n=1;
 assert jsonb_array_length(public.bank_push_targets(token))=1;
 assert public.bank_push_targets(token)='[]'::jsonb;
 insert into private.push_tickets(item_id) values(i) returning ticket into token;
 update private.capture_inbox set state='skip' where id=i;
 assert public.bank_push_targets(token)='[]'::jsonb;
 delete from auth.sessions where id=sid;
 assert not exists(select from private.bank_push where owner=u);
end $$;
rollback;
