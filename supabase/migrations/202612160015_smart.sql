set lock_timeout='5s';
alter table private.capture_pending drop constraint capture_pending_bank_check,
 add constraint capture_pending_bank_check check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO','BILL','SMART','MBSMART'));
alter table private.capture_keys drop constraint capture_keys_bank_check,
 add constraint capture_keys_bank_check check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO','BILL','SMART','MBSMART'));

-- Only the last outcome is retained. No notification text or additional identifier.
alter table private.capture_keys add column last_run timestamptz, add column outcome text;
create or replace function public.capture_receive(device_key text, signed_vnd text, local_time text) returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; movement_value int;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$' then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8')) and bank not in ('AUTO','BILL','SMART','MBSMART') and expires>now() for update;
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
  'expires',expires,'pending',pending,'received',received,'run',last_run,'outcome',outcome)), '{}'::jsonb)
 from (
  select bank,k.expires,case when k.last_run>=k.expires-interval '90 days' then k.last_run end last_run,k.outcome,p.expires as pending,
   (select max(received) from private.capture_inbox i where i.owner=auth.uid() and case when coalesce(k.bank,p.bank)='AUTO' then i.via_auto when coalesce(k.bank,p.bank)='BILL' then i.from_receipt when coalesce(k.bank,p.bank)='SMART' then i.smart_reason is not null and i.bank='TCB' when coalesce(k.bank,p.bank)='MBSMART' then i.smart_reason is not null and i.bank='MB' else i.smart_reason is null and i.bank=coalesce(k.bank,p.bank) and not i.via_auto and not i.from_receipt end) received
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
 if bank_code in ('AUTO','BILL','SMART','MBSMART') then raise exception 'use capture_start'; end if;
 secret:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.capture_keys values(u,bank_code,sha256(convert_to(secret,'UTF8')),now()+interval '90 days')
 on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;
create or replace function public.bank_push_targets(item uuid) returns jsonb
language sql security definer set search_path='' as $$
 with claimed as (
   delete from private.push_tickets where ticket=item and created>now()-interval '5 minutes' returning item_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('automatic',coalesce(i.smart_reason='auto',false),'id',d.id,'endpoint',d.endpoint,
   'keys',jsonb_build_object('auth',d.auth_key,'p256dh',d.p256dh))),'[]')
 from private.bank_push d join private.capture_inbox i using(owner)
 join auth.sessions s on s.id=d.login and s.user_id=d.owner
 where i.id=(select item_id from claimed) and (i.state='pending' or (i.state='expenses' and i.smart_reason='auto'))
 and (s.not_after is null or s.not_after>now())
$$;
-- A single-use ticket is still claimed only after the inbox/ledger transaction commits.
drop trigger bank_push_after_insert on private.capture_inbox;
create trigger bank_push_after_insert after insert on private.capture_inbox
 for each row when ((new.state='pending' and new.smart_reason is distinct from 'matching') or new.smart_reason='auto') execute function private.notify_bank_push();


create trigger bank_push_after_matching after update of smart_reason on private.capture_inbox
 for each row when (old.smart_reason='matching' and new.smart_reason is distinct from 'matching')
 execute function private.notify_bank_push();

-- Use the same account lock and cursor as direct Smart capture.
create function private.book_smart(i private.capture_inbox) returns void
language plpgsql set search_path='' as $$
declare rid text:='capture-'||i.id;
begin
 insert into public.expenses(user_id,id,created_at,updated_at,rev,date,text,amount,category,created_by)
 values(i.owner,rid,now(),now(),1,i.occurred::date,i.smart_label,-i.movement,i.smart_group,'quick');
 insert into private.versions(user_id,table_name,id,rev) values(i.owner,'expenses',rid,1);
 insert into private.account_state(user_id,cursor) values(i.owner,1)
 on conflict(user_id) do update set cursor=private.account_state.cursor+1;
end $$;
revoke all on function private.book_smart(private.capture_inbox) from public,anon,authenticated;

create or replace function public.capture_tcb(device_key text, signed_vnd text, local_time text, hint text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 u uuid; stamp timestamp; delta int; item uuid; reason text; label text; cat text; learned text; source_key text; origin_bank text; v2 boolean:=left(hint,3)='v2:'; row_data private.capture_inbox;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd <> '0' and signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$'
 or hint is null or length(hint)>32 then return false; end if;
 select owner,bank into u,source_key from private.capture_keys where bank in ('SMART','MBSMART') and expires>now()
   and digest=sha256(convert_to(device_key,'UTF8')) for update;
 if not found or (select read_only from private.controls where id) then return false; end if;
 origin_bank:=case when source_key='SMART' then 'TCB' else 'MB' end;
 if v2 then hint:=substr(hint,4); end if;
 if signed_vnd='0' then
   if not v2 or hint not in ('filtered','multiple','missing') then return false; end if;
   update private.capture_keys set last_run=now(),outcome=hint where owner=u and bank=source_key;
   return true;
 end if;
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
   -- Old TCB phones keep their existing behaviour until a second source is paired.
   if v2 or source_key='MBSMART' or exists(select from private.capture_keys where owner=u
      and bank in ('MBSMART','MB','AUTO') and expires>now()) then reason:='matching';
   else reason:='auto'; end if;
 end if;
 delete from private.capture_inbox where owner=u and received<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,state,smart_reason,smart_label,smart_group)
 values(u,origin_bank,delta,stamp,case when reason='auto' then 'expenses' else 'pending' end,reason,label,cat)
 on conflict(owner,bank,occurred,movement) do nothing returning id into item;
 update private.capture_keys set last_run=now(),outcome=case when item is null then 'repeat' else 'received' end
 where owner=u and bank=source_key;
 if item is null or reason<>'auto' then return true; end if;

 select * into strict row_data from private.capture_inbox where id=item;
 perform private.book_smart(row_data);
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;

create index capture_matching on private.capture_inbox(received) where state='pending' and smart_reason='matching';
create function private.settle_smart() returns void language plpgsql set search_path='' as $$
declare candidate record; i private.capture_inbox; result text;
begin
 if (select read_only from private.controls where id) then return; end if;
 for candidate in select id,owner from private.capture_inbox where state='pending' and smart_reason='matching'
     and received<=now()-interval '5 minutes' order by received limit 200 loop
   if not pg_try_advisory_xact_lock(hashtextextended(candidate.owner::text,0)) then continue; end if;
   select * into i from private.capture_inbox where id=candidate.id and state='pending' and smart_reason='matching' for update;
   if not found then continue; end if;
   if exists(select from private.capture_inbox j where j.owner=i.owner and j.movement=-i.movement
      and j.occurred between i.occurred-interval '5 minutes' and i.occurred+interval '5 minutes') then
     result:='internal';
   elsif not exists(select from private.capture_keys where owner=i.owner and expires>now()
      and bank=case when i.bank='TCB' then 'SMART' else 'MBSMART' end and expires-interval '90 days'<=i.received)
      or i.received<now()-interval '1 day' then result:='unknown';
   elsif i.receipt_note is not null or exists(select from public.expenses where user_id=i.owner and amount=-i.movement and date=i.occurred::date)
      or exists(select from private.capture_inbox j where j.owner=i.owner and j.id<>i.id and j.movement=i.movement
      and (j.occurred::date=i.occurred::date or j.occurred between i.occurred-interval '5 minutes' and i.occurred+interval '5 minutes')) then
     result:='duplicate';
   else
     perform private.book_smart(i);
     result:='auto';
   end if;
   update private.capture_inbox set smart_reason=result,state=case when result='auto' then 'expenses' else 'pending' end where id=i.id;
 end loop;
end $$;
revoke all on function private.settle_smart() from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('sidekick-settle-smart','* * * * *','select private.settle_smart()');
