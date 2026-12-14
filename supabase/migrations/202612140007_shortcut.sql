set lock_timeout='5s';
-- One short-lived challenge per bank. No plaintext credentials at rest.
create table private.capture_pending(
 owner uuid references auth.users(id) on delete cascade,
 bank text check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO')),
 challenge bytea unique,
 candidate bytea unique,
 expires timestamptz not null,
 primary key(owner,bank)
);
alter table private.capture_pending enable row level security;
revoke all on private.capture_pending from public,anon,authenticated;

create function public.capture_start(bank_code text, cancel_only boolean default false) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); code text;
begin
 if u is null or cancel_only is null or (select read_only from private.controls where id) then raise exception 'unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||bank_code,41));
 delete from private.capture_pending where owner=u and bank=bank_code;
 if cancel_only then return 'cancelled'; end if;
 code:='SK-'||bank_code||'-'||replace(gen_random_uuid()::text,'-','');
 insert into private.capture_pending values(u,bank_code,sha256(convert_to(code,'UTF8')),null,clock_timestamp()+interval '2 minutes');
 return code;
end $$;

create function public.capture_exchange(pair_code text, bank_code text) returns text
language plpgsql security definer set search_path='' as $$
declare secret text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if pair_code is null or length(pair_code)>45 or (select read_only from private.controls where id) then return null; end if;
 update private.capture_pending set challenge=null,candidate=sha256(convert_to(secret,'UTF8'))
 where challenge=sha256(convert_to(pair_code,'UTF8')) and bank=bank_code and expires>clock_timestamp();
 if found then return secret; end if;
 return null;
end $$;

-- Confirm from the stored key. Retrying a lost response is safe.
create function public.capture_verify(device_key text,bank_code text) returns boolean
language plpgsql security definer set search_path='' as $$
declare d bytea; u uuid;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or (select read_only from private.controls where id) then return false; end if;
 d:=sha256(convert_to(device_key,'UTF8'));
 select owner into u from private.capture_pending where candidate=d and bank=bank_code;
 if found then
  perform pg_advisory_xact_lock(hashtextextended(u::text||bank_code,41));
  delete from private.capture_pending where owner=u and bank=bank_code and candidate=d and expires>clock_timestamp();
  if found then
   insert into private.capture_keys values(u,bank_code,d,now()+interval '90 days')
   on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
   return true;
  end if;
 end if;
 return exists(select from private.capture_keys where digest=d and bank=bank_code and expires>now());
end $$;


-- Auto is a separate write-only credential. Never accept it on the legacy route.
alter table private.capture_keys drop constraint capture_keys_bank_check,
 add constraint capture_keys_bank_check check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER','AUTO'));
alter table private.capture_inbox add column via_auto boolean not null default false;

create function public.capture_auto(device_key text, source_app text, signed_vnd text, local_time text, bank_time text) returns boolean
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
 delete from private.capture_inbox where owner=k.owner and received<now()-interval '30 days';
 insert into private.capture_inbox(owner,bank,movement,occurred,via_auto)
 values(k.owner,b,signed_vnd::int,stamp,true) on conflict do nothing;
 return true;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
revoke all on function public.capture_auto(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.capture_auto(text,text,text,text,text) to anon;

create or replace function public.capture_receive(device_key text, signed_vnd text, local_time text) returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; movement_value int;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$' then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8')) and bank<>'AUTO' and expires>now() for update;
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

create function public.capture_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(bank,jsonb_build_object(
  'expires',expires,'pending',pending,'received',received)), '{}'::jsonb)
 from (
  select bank,k.expires,p.expires as pending,
   (select max(received) from private.capture_inbox i where i.owner=auth.uid() and case when coalesce(k.bank,p.bank)='AUTO' then i.via_auto else i.bank=coalesce(k.bank,p.bank) and not i.via_auto end) received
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
 if bank_code='AUTO' then raise exception 'use capture_start'; end if;
 secret:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.capture_keys values(u,bank_code,sha256(convert_to(secret,'UTF8')),now()+interval '90 days')
 on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;
revoke all on function public.capture_start(text,boolean),public.capture_status(),public.capture_exchange(text,text),public.capture_verify(text,text) from public,anon,authenticated;
grant execute on function public.capture_start(text,boolean),public.capture_status() to authenticated;
grant execute on function public.capture_exchange(text,text),public.capture_verify(text,text) to anon;
