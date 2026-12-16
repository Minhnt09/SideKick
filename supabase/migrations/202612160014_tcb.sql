set lock_timeout='5s';
alter table private.capture_pending drop constraint capture_pending_bank_check,
 add constraint capture_pending_bank_check check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO','BILL','SMART'));
alter table private.capture_keys drop constraint capture_keys_bank_check,
 add constraint capture_keys_bank_check check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO','BILL','SMART'));
alter table private.capture_inbox add column smart_reason text, add column smart_label text, add column smart_group text;
create or replace function public.capture_list() returns jsonb
language sql security definer stable set search_path='' as $$
 select jsonb_build_object('banks',coalesce((select jsonb_agg(bank) from private.capture_keys where owner=auth.uid() and expires>now()),'[]'),
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'bank',bank,'amount',movement,'time',occurred,'state',state,
 'reason',smart_reason,'label',smart_label,'category',smart_group,'receipt',receipt_note,'similar',i.state='pending' and exists(
   select from private.capture_inbox j where j.owner=i.owner and j.id<>i.id and j.movement=i.movement
   and (i.receipt_note is not null or j.receipt_note is not null)
   and j.occurred between i.occurred-interval '2 minutes' and i.occurred+interval '2 minutes'
   and j.state in ('pending','expenses') and j.received>=now()-interval '30 days'
 )) order by received desc)
 from (select * from private.capture_inbox where owner=auth.uid() and received>=now()-interval '30 days' order by (state='pending') desc,received desc limit 200) i),'[]'))
$$;

create or replace function public.capture_receive(device_key text, signed_vnd text, local_time text) returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; movement_value int;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$' then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8')) and bank not in ('AUTO','BILL','SMART') and expires>now() for update;
 if not found or (select read_only from private.controls where id) then return false; end if;
 stamp:=local_time::timestamp;
 if stamp not between timezone('Asia/Ho_Chi_Minh',now())-interval '7 days' and timezone('Asia/Ho_Chi_Minh',now())+interval '10 minutes' then return false; end if;
 movement_value:=signed_vnd::int;
 if (select count(*) from private.capture_inbox where owner=k.owner and received>now()-interval '1 hour')>=60 then return false; end if;
 delete from private.capture_inbox where owner=k.owner and received<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred) values(k.owner,k.bank,movement_value,stamp) on conflict do nothing;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;

create or replace function public.capture_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(bank,jsonb_build_object(
  'expires',expires,'pending',pending,'received',received)), '{}'::jsonb)
 from (
  select bank,k.expires,p.expires as pending,
   (select max(received) from private.capture_inbox i where i.owner=auth.uid() and case when coalesce(k.bank,p.bank)='AUTO' then i.via_auto when coalesce(k.bank,p.bank)='BILL' then i.from_receipt when coalesce(k.bank,p.bank)='SMART' then i.smart_reason is not null else i.smart_reason is null and i.bank=coalesce(k.bank,p.bank) and not i.via_auto and not i.from_receipt end) received
  from private.capture_keys k full join private.capture_pending p using(owner,bank)
  where owner=auth.uid() and (k.expires>now() or p.expires>now())
 ) s;
$$;

-- Legacy rotation and revocation also invalidate pending pairings.
create or replace function public.capture_pair(bank_code text, disconnect boolean) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); secret text;
begin
 if u is null or disconnect is null or (select read_only from private.controls where id) then raise exception 'unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||bank_code,41));
 delete from private.capture_pending where owner=u and bank=bank_code;
 if disconnect then
  delete from private.capture_keys where owner=u and bank=bank_code;
  return 'revoked';
 end if;
 if bank_code in ('AUTO','BILL','SMART') then raise exception 'use capture_start'; end if;
 secret:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.capture_keys values(u,bank_code,sha256(convert_to(secret,'UTF8')),now()+interval '90 days')
 on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;
create or replace function public.bank_push_targets(item uuid) returns jsonb
language sql security definer set search_path='' as $$
 with claimed as (
   delete from private.push_tickets where ticket=item returning item_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('automatic',coalesce(i.smart_reason='auto',false),'id',d.id,'endpoint',d.endpoint,
   'keys',jsonb_build_object('auth',d.auth_key,'p256dh',d.p256dh))),'[]')
 from private.bank_push d join private.capture_inbox i using(owner)
 join auth.sessions s on s.id=d.login and s.user_id=d.owner
 where i.id=(select item_id from claimed) and (i.state='pending' or (i.state='expenses' and i.smart_reason='auto')) and i.received>now()-interval '5 minutes'
 and (s.not_after is null or s.not_after>now())
$$;
-- A single-use ticket is still claimed only after the inbox/ledger transaction commits.
drop trigger bank_push_after_insert on private.capture_inbox;
create trigger bank_push_after_insert after insert on private.capture_inbox
 for each row when (new.state='pending' or new.smart_reason='auto') execute function private.notify_bank_push();

create function public.capture_tcb(device_key text, signed_vnd text, local_time text, hint text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 u uuid; stamp timestamp; delta int; item uuid; reason text; label text; cat text; learned text; rid text;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$'
 or hint is null or length(hint)>32 then return false; end if;
 select owner into u from private.capture_keys where bank='SMART' and expires>now()
   and digest=sha256(convert_to(device_key,'UTF8')) for update;
 if not found or (select read_only from private.controls where id) then return false; end if;
 stamp:=local_time::timestamp;
 if stamp not between timezone('Asia/Ho_Chi_Minh',now())-interval '7 days' and timezone('Asia/Ho_Chi_Minh',now())+interval '10 minutes' then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if (select count(*) from private.capture_inbox where owner=u and received>now()-interval '1 hour')>=60 then return false; end if;
 delta:=signed_vnd::int;
 select title,category into label,cat from (values
 ('highlands','Highlands Coffee','food'),('phuc long','Phúc Long','food'),('phúc long','Phúc Long','food'),
 ('grabfood','GrabFood','food'),('shopeefood','ShopeeFood','food'),('kfc','KFC','food'),
 ('ăn sáng','Ăn sáng','food'),('an sang','Ăn sáng','food'),('ăn trưa','Ăn trưa','food'),('an trua','Ăn trưa','food'),
 ('ăn tối','Ăn tối','food'),('an toi','Ăn tối','food'),('ca phe','Cà phê','food'),('cà phê','Cà phê','food'),
 ('grabbike','GrabBike','transport'),('grabcar','GrabCar','transport'),('xanh sm','Xanh SM','transport'),
 ('do xang','Đổ xăng','transport'),('đổ xăng','Đổ xăng','transport'),
 ('shopee','Shopee','shopping'),('lazada','Lazada','shopping'),('winmart','WinMart','shopping'),
 ('evn','EVN','bills'),('tien dien','Tiền điện','bills'),('tiền điện','Tiền điện','bills'),
 ('tien nuoc','Tiền nước','bills'),('tiền nước','Tiền nước','bills'),
 ('netflix','Netflix','fun'),('spotify','Spotify','fun'),('long chau','Long Châu','health'),
 ('long châu','Long Châu','health'),('pharmacity','Pharmacity','health')
 ) rules(keyword,title,category) where keyword=lower(trim(hint));
 if hint='internal' or exists(select from private.capture_inbox where owner=u and movement=-delta
  and occurred between stamp-interval '5 minutes' and stamp+interval '5 minutes') then reason:='internal';
 elsif delta>0 then reason:='income'; label:=null; cat:=null;
 elsif exists(select from public.expenses where user_id=u and date=stamp::date and amount=-delta)
  or exists(select from private.capture_inbox where owner=u and movement=delta and
    (occurred::date=stamp::date or occurred between stamp-interval '5 minutes' and stamp+interval '5 minutes')) then reason:='duplicate';
 elsif cat is null then reason:='unknown';
 else
   -- Prefer a consistent recent classification from this account only.
   select min(category) into learned from
    (select category from public.expenses where user_id=u and lower(text)=lower(label)
     order by updated_at desc,id limit 3) h having count(*)>=2 and min(category)=max(category);
   cat:=coalesce(learned,cat);
   reason:='auto';
 end if;
 delete from private.capture_inbox where owner=u and received<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,state,smart_reason,smart_label,smart_group)
 values(u,'TCB',delta,stamp,case when reason='auto' then 'expenses' else 'pending' end,reason,label,cat)
 on conflict(owner,bank,occurred,movement) do nothing returning id into item;
 if item is null or reason<>'auto' then return true; end if;
 -- Same revision/cursor contract as apply_command_v2, without impersonating an authenticated user.
 rid:='capture-'||item;
 insert into public.expenses(user_id,id,created_at,updated_at,rev,date,text,amount,category,created_by)
 values(u,rid,now(),now(),1,stamp::date,label,-delta,cat,'quick');
 insert into private.versions(user_id,table_name,id,rev) values(u,'expenses',rid,1);
 insert into private.account_state(user_id,cursor) values(u,1)
 on conflict(user_id) do update set cursor=private.account_state.cursor+1;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function public.capture_tcb(text,text,text,text) from public,anon,authenticated;
grant execute on function public.capture_tcb(text,text,text,text) to anon;
