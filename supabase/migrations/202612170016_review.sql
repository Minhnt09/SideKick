-- Apply in one transaction. Preserve booked history and outstanding reviews.
set lock_timeout='5s';
select cron.unschedule('sidekick-settle-smart') where exists(select from cron.job where jobname='sidekick-settle-smart');
drop trigger bank_push_after_matching on private.capture_inbox;
drop function private.settle_smart();
drop function private.book_smart(private.capture_inbox);
update private.capture_inbox set smart_reason='suggested' where state='pending' and smart_reason='matching';

-- Legacy clients have no replay id. Retain their original de-duplication only for legacy events.
alter table private.capture_inbox add column event_key text, add column decided_at timestamptz;
create unique index capture_replay on private.capture_inbox(owner,event_key) where event_key is not null;
create unique index capture_legacy on private.capture_inbox(owner,bank,occurred,movement) where event_key is null;
alter table private.capture_inbox drop constraint capture_inbox_owner_bank_occurred_movement_key;
create function private.review_hint(hint text) returns table(label text,category_id text)
language sql immutable set search_path='' as $$
 select title,category from (values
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
$$;
revoke all on function private.review_hint from public,anon,authenticated;

create or replace function public.capture_tcb(device_key text, signed_vnd text, local_time text, hint text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 u uuid; stamp timestamp; delta int; item uuid; reason text; label text; cat text; learned text; source_key text; origin_bank text; v2 boolean:=left(hint,3)='v2:';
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
 select * into label,cat from private.review_hint(hint);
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
   reason:='suggested';
 end if;
 delete from private.capture_inbox where owner=u and state<>'pending' and coalesce(decided_at,received)<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,state,smart_reason,smart_label,smart_group)
 values(u,origin_bank,delta,stamp,'pending',reason,label,cat)
 on conflict(owner,bank,occurred,movement) where event_key is null do nothing returning id into item;
 update private.capture_keys set last_run=now(),outcome=case when item is null then 'repeat' else 'received' end
 where owner=u and bank=source_key;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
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
 delete from private.capture_inbox where owner=k.owner and state<>'pending' and coalesce(decided_at,received)<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred) values(k.owner,k.bank,movement_value,stamp) on conflict do nothing;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
create or replace function public.capture_receipt(device_key text,bank_code text,amount_vnd text,receipt_time text,memo text)
returns integer language plpgsql security definer set search_path='' as $$
declare u uuid; stamp timestamp; parts text[]; amount int; new_id uuid;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$'
 or bank_code is null or bank_code not in ('VCB','TCB','MB','BIDV','ACB','OTHER')
 or amount_vnd is null or amount_vnd !~ '^[1-9][0-9]{0,8}$'
 or receipt_time is null or length(receipt_time)>19
 or memo is null or length(trim(memo)) not between 1 and 100
 or memo ~* '[[:cntrl:]]|otp|cvv|mật khẩu|mã xác thực|[0-9]([ .-]*[0-9]){4}|@|https?://' then return 0; end if;
 select owner into u from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8'))
  and bank='BILL' and expires>now() for update;
 if not found or (select read_only from private.controls where id) then return 0; end if;
 parts:=regexp_match(receipt_time,'^([0-9]{2})[./-]([0-9]{2})[./-](20[0-9]{2}) ([01][0-9]|2[0-3]):([0-5][0-9])(?::([0-5][0-9]))?$');
 if parts is null then return 0; end if;
 stamp:=make_timestamp(parts[3]::int,parts[2]::int,parts[1]::int,parts[4]::int,parts[5]::int,coalesce(parts[6]::int,0));
 if stamp not between timezone('Asia/Ho_Chi_Minh',now())-interval '7 days' and timezone('Asia/Ho_Chi_Minh',now())+interval '10 minutes' then return 0; end if;
 if (select count(*) from private.capture_inbox where owner=u and received>now()-interval '1 hour')>=60 then return 0; end if;
 amount:=-amount_vnd::int;
 delete from private.capture_inbox where owner=u and state<>'pending' and coalesce(decided_at,received)<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,receipt_note,from_receipt)
 values(u,bank_code,amount,stamp,trim(memo),true)
 on conflict(owner,bank,occurred,movement) where event_key is null do nothing returning id into new_id;
 if new_id is not null then return 1; end if;
 -- An earlier notification can gain a description, never a second push or a changed decision.
 update private.capture_inbox set receipt_note=trim(memo) where owner=u and bank=bank_code
   and event_key is null and occurred=stamp and movement=amount and state='pending' and receipt_note is null;
 return 2;
exception when invalid_datetime_format or datetime_field_overflow then return 0;
end $$;
create or replace function public.capture_auto(device_key text, source_app text, signed_vnd text, local_time text, bank_time text) returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; b text; parts text[];
begin
 b:=case lower(trim(source_app))
   when 'mb bank' then 'MB' when 'mbbank' then 'MB'
   when 'vcb digibank' then 'VCB' when 'vcb' then 'VCB' when 'vietcombank' then 'VCB'
   when 'techcombank' then 'TCB' when 'techcombank mobile' then 'TCB'
   when 'bidv' then 'BIDV' when 'bidv smartbanking' then 'BIDV' when 'smartbanking' then 'BIDV'
   when 'acb one' then 'ACB' when 'acb' then 'ACB' end;
 if b is null or device_key is null or device_key !~ '^[a-f0-9]{64}$'
 or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$'
 or bank_time is null then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8'))
  and bank='AUTO' and expires>now() for update;
 if not found or (select read_only from private.controls where id) then return false; end if;
 stamp:=local_time::timestamp;
 if bank_time<>'' and bank_time<>'-' then
  parts:=regexp_match(bank_time,'^([0-9]{2})/([0-9]{2})/(?:20)?([0-9]{2}) ([01][0-9]|2[0-3]):([0-5][0-9])(?::([0-5][0-9]))?$');
  if parts is null then return false; end if;
  stamp:=make_timestamp(2000+parts[3]::int,parts[2]::int,parts[1]::int,parts[4]::int,parts[5]::int,coalesce(parts[6]::int,0));
 end if;
 if stamp not between timezone('Asia/Ho_Chi_Minh',now())-interval '7 days' and timezone('Asia/Ho_Chi_Minh',now())+interval '10 minutes' then return false; end if;
 if (select count(*) from private.capture_inbox where owner=k.owner and received>now()-interval '1 hour')>=60 then return false; end if;
 delete from private.capture_inbox where owner=k.owner and state<>'pending' and coalesce(decided_at,received)<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,via_auto)
 values(k.owner,b,signed_vnd::int,stamp,true) on conflict do nothing;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
create or replace function public.capture_event(event_id text,device_key text, source_app text, signed_vnd text, local_time text, bank_time text, hint text default 'unknown') returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; b text; parts text[]; label text; cat text;
begin
 event_id:=lower(event_id);
 if hint is null or length(hint)>32 then return false; end if;
 b:=case lower(trim(source_app))
   when 'mb bank' then 'MB' when 'mbbank' then 'MB'
   when 'vcb digibank' then 'VCB' when 'vcb' then 'VCB' when 'vietcombank' then 'VCB'
   when 'techcombank' then 'TCB' when 'techcombank mobile' then 'TCB'
   when 'bidv' then 'BIDV' when 'bidv smartbanking' then 'BIDV' when 'smartbanking' then 'BIDV'
   when 'acb one' then 'ACB' when 'acb' then 'ACB' end;
 if event_id is null or event_id !~ '^[a-f0-9]{64}$' or b is null or device_key is null or device_key !~ '^[a-f0-9]{64}$'
 or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$'
 or bank_time is null then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8'))
  and bank='AUTO' and expires>now() for update;
 if not found or (select read_only from private.controls where id) then return false; end if;
 stamp:=local_time::timestamp;
 if bank_time<>'' and bank_time<>'-' then
  parts:=regexp_match(bank_time,'^([0-9]{2})/([0-9]{2})/(?:20)?([0-9]{2}) ([01][0-9]|2[0-3]):([0-5][0-9])(?::([0-5][0-9]))?$');
  if parts is null then return false; end if;
  stamp:=make_timestamp(2000+parts[3]::int,parts[2]::int,parts[1]::int,parts[4]::int,parts[5]::int,coalesce(parts[6]::int,0));
 end if;
 -- Authenticate and verify the immutable payload before acknowledging a retry.
 if exists(select from private.capture_inbox where owner=k.owner and event_key=event_id) then
   return exists(select from private.capture_inbox where owner=k.owner and event_key=event_id
     and bank=b and movement=signed_vnd::int and occurred=stamp);
 end if;
 if stamp not between timezone('Asia/Ho_Chi_Minh',now())-interval '7 days' and timezone('Asia/Ho_Chi_Minh',now())+interval '10 minutes' then return false; end if;
 if (select count(*) from private.capture_inbox where owner=k.owner and received>now()-interval '1 hour')>=60 then return false; end if;
 delete from private.capture_inbox where owner=k.owner and state<>'pending' and coalesce(decided_at,received)<now()-interval '30 days';
 if signed_vnd::int<0 then select * into label,cat from private.review_hint(hint); end if;
 insert into private.capture_inbox(owner,bank,movement,occurred,via_auto,event_key,smart_label,smart_group)
 values(k.owner,b,signed_vnd::int,stamp,true,event_id,label,cat);
 update private.capture_keys set last_run=now(), outcome='received' where owner=k.owner and bank='AUTO';
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function public.capture_event from public,anon,authenticated;
grant execute on function public.capture_event to anon;
create or replace function public.capture_list() returns jsonb
language sql security definer stable set search_path='' as $$
 select jsonb_build_object('banks',coalesce((select jsonb_agg(bank) from private.capture_keys where owner=auth.uid() and expires>now()),'[]'),
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'bank',bank,'amount',movement,'time',occurred,'state',state,
 'reason',smart_reason,'label',smart_label,'category',smart_group,'receipt',receipt_note,'similar',i.state='pending' and exists(
   select from private.capture_inbox j where j.owner=i.owner and j.id<>i.id and j.movement=i.movement
   and (j.bank=i.bank or i.receipt_note is not null or j.receipt_note is not null)
   and j.occurred between i.occurred-interval '2 minutes' and i.occurred+interval '2 minutes'
   and j.state in ('pending','expenses','incomes')
 )) order by coalesce(decided_at,received) desc)
 from (select * from private.capture_inbox where owner=auth.uid() and state='pending' union all (select * from private.capture_inbox where owner=auth.uid() and state<>'pending' and coalesce(decided_at,received)>=now()-interval '30 days' order by coalesce(decided_at,received) desc limit 200)) i),'[]'))
$$;
create or replace function public.capture_decide(item_id uuid, decision text, details jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare i private.capture_inbox; stamp timestamptz:=now(); dest text; val jsonb; rid text:='capture-'||item_id;
begin
 if (select read_only from private.controls where id) then return false; end if;
 -- Serialize the duplicate check with writes from every device for this account.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into i from private.capture_inbox where owner=auth.uid() and id=item_id for update;
 if not found then return false; end if;
 if decision='undo' and i.state in ('expenses','incomes') then
  perform public.apply_command_v2(gen_random_uuid(),jsonb_build_array(jsonb_build_object('table',i.state,'id',rid,'expectedRev',1,'after',null)));
  dest:='undone';
 elsif i.state<>'pending' then return false;
 elsif decision in ('skip','internal') then dest:=decision;
 elsif decision='save' then
  if coalesce(details->>'confirmed','')<>'true' and exists(
    select from public.expenses e where e.user_id=i.owner and e.amount=-i.movement and e.date=i.occurred::date
    union all select from public.incomes e where e.user_id=i.owner and e.amount=i.movement and e.date=i.occurred::date
  ) then raise exception 'confirm_duplicate' using errcode='P0001'; end if;
  dest:=case when i.movement>0 then 'incomes' else 'expenses' end;
  val:=jsonb_build_object('id',rid,'rev',1,'created_at',stamp,'updated_at',stamp,'created_by','quick',
   'amount',abs(i.movement),'date',i.occurred::date,'text',details->>'text',
   case when i.movement>0 then 'source' else 'category' end,details->>'group');
  perform public.apply_command_v2(item_id,jsonb_build_array(jsonb_build_object('table',dest,'id',rid,'expectedRev',0,'after',val)));
 else return false; end if;
 update private.capture_inbox set state=dest,decided_at=stamp where id=item_id;
 return true;
end $$;
