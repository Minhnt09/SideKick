set lock_timeout='5s';
-- One short-lived challenge per bank. No plaintext credentials at rest.
create table private.capture_pending(
 owner uuid references auth.users(id) on delete cascade,
 bank text check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER')),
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

create function public.capture_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(bank,jsonb_build_object(
  'expires',expires,'pending',pending,'received',received)), '{}'::jsonb)
 from (
  select bank,k.expires,p.expires as pending,
   (select max(received) from private.capture_inbox i where i.owner=auth.uid() and i.bank=coalesce(k.bank,p.bank)) received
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
 secret:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.capture_keys values(u,bank_code,sha256(convert_to(secret,'UTF8')),now()+interval '90 days')
 on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;
revoke all on function public.capture_start(text,boolean),public.capture_status(),public.capture_exchange(text,text),public.capture_verify(text,text) from public,anon,authenticated;
grant execute on function public.capture_start(text,boolean),public.capture_status() to authenticated;
grant execute on function public.capture_exchange(text,text),public.capture_verify(text,text) to anon;
