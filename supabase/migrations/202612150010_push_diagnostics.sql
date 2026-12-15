set lock_timeout='5s';
-- Two bounded snapshots per session. No endpoint, message, bank or transaction fields.
create table private.push_diagnostics (
 login uuid references auth.sessions on delete cascade,
 kind text check(kind in ('test','review')),
 device uuid not null,
 ticket uuid not null,
 provider text not null,
 stage text not null,
 queued timestamptz not null default now(),
 updated timestamptz not null default now(),
 primary key(login,kind)
);
alter table private.push_diagnostics enable row level security;
revoke all on private.push_diagnostics from public,anon,authenticated;
create index push_diagnostic_ticket on private.push_diagnostics(ticket);

create function private.push_queued() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid; recipient uuid; job uuid;
begin
 if tg_table_name='push_tests' then
  target:=new.device_id; recipient:=new.owner; job:=new.token;
 else
  select owner into recipient from private.capture_inbox where id=new.item_id;
  job:=new.ticket;
 end if;
 insert into private.push_diagnostics(login,kind,device,ticket,provider,stage)
 select distinct on (login) login,case when target is null then 'review' else 'test' end,id,job,
   case when endpoint like 'https://web.push.apple.com/%' then 'Apple' else 'Google' end,'queued'
 from private.bank_push where owner=recipient and (target is null or id=target)
 order by login,id
 on conflict(login,kind) do update set device=excluded.device,ticket=excluded.ticket,
 provider=excluded.provider,stage='queued',queued=now(),updated=now()
 where push_diagnostics.queued<=excluded.queued;
 return new;
exception when others then
 raise warning 'Unable to record push diagnostic';
 return new;
end $$;
revoke all on function private.push_queued from public,anon,authenticated;
create trigger push_test_status after insert or update of token on private.push_tests
 for each row when (new.token is not null) execute function private.push_queued();
create trigger push_review_status after insert on private.push_tickets
 for each row execute function private.push_queued();

create function public.record_push_result(job uuid,target uuid,result text) returns void
language sql security definer set search_path='' as $$
 update private.push_diagnostics set stage=result,updated=now()
 where ticket=job and stage='queued' and
 ((device=target and result in ('accepted','expired','auth','limited','provider','network','invalid','rejected'))
 or (target is null and result='skipped'))
$$;
revoke all on function public.record_push_result from public,anon,authenticated;
grant execute on function public.record_push_result to service_role;

create function public.push_diagnostics() returns jsonb
language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'provider',provider,
  'stage',case when stage='queued' and queued<now()-interval '90 seconds' then 'unknown' else stage end,
  'updated',updated) order by updated desc),'[]')
 from private.push_diagnostics p join auth.sessions s on s.id=p.login
 where s.user_id=auth.uid() and p.login=(auth.jwt()->>'session_id')::uuid
$$;
revoke all on function public.push_diagnostics from public,anon;
grant execute on function public.push_diagnostics to authenticated;
