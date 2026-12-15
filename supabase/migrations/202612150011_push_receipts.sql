set lock_timeout='5s';
alter table private.push_diagnostics
 add column proof_hash bytea,
 add column sent_at timestamptz,
 add column received_at timestamptz,
 add column confirmed_at timestamptz;
create unique index push_proof on private.push_diagnostics(proof_hash) where proof_hash is not null;

-- A new attempt supersedes the previous receipt, even if its callback is still in flight.
create function private.clear_push_receipt() returns trigger
language plpgsql set search_path='' as $$
begin
 new.proof_hash:=null;
 new.sent_at:=null;
 new.received_at:=null;
 new.confirmed_at:=null;
 return new;
end $$;
revoke all on function private.clear_push_receipt from public,anon,authenticated;
create trigger replace_receipt before update of ticket on private.push_diagnostics
 for each row execute function private.clear_push_receipt();

-- The encrypted Web Push envelope carries this one-time random capability, never a login.
create function public.begin_push_receipt(job uuid,target uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare proof uuid:=gen_random_uuid();
begin
 update private.push_diagnostics set proof_hash=sha256(uuid_send(proof)),sent_at=clock_timestamp()
 where ticket=job and device=target and stage='queued' and sent_at is null;
 if found then return proof; end if;
 return null;
end $$;
revoke all on function public.begin_push_receipt from public,anon,authenticated;
grant execute on function public.begin_push_receipt to service_role;

-- Do not reveal whether a proof matched. Replays and stale subscriptions cannot change the record.
create function public.confirm_push_receipt(proof uuid,received timestamptz) returns void
language sql security definer set search_path='' as $$
 update private.push_diagnostics p
 set confirmed_at=clock_timestamp(),received_at=received,proof_hash=null
 where proof_hash=sha256(uuid_send(proof)) and sent_at>now()-interval '10 minutes'
 and received between now()-interval '1 day' and now()+interval '1 day'
 and exists(select from private.bank_push d where d.id=p.device and d.login=p.login)
$$;
revoke all on function public.confirm_push_receipt from public,authenticated;
grant execute on function public.confirm_push_receipt to anon;

create or replace function public.push_diagnostics() returns jsonb
language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'provider',provider,
  'stage',case when stage='queued' and queued<now()-interval '90 seconds' then 'unknown' else stage end,
  'updated',updated,'sent',sent_at,'received',received_at,'confirmed',confirmed_at,
  'latencyMs',case when received_at between sent_at and confirmed_at
    then round(extract(epoch from (received_at-sent_at))*1000) end)
  order by updated desc),'[]')
 from private.push_diagnostics p join auth.sessions s on s.id=p.login
 where s.user_id=auth.uid() and p.login=(auth.jwt()->>'session_id')::uuid
$$;
