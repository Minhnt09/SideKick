-- A device can submit a signed VND movement, never read or post to the ledger.
set lock_timeout='5s';
create table private.capture_keys(
 owner uuid references auth.users(id) on delete cascade,
 bank text check(bank in ('VCB','TCB','MB','BIDV','ACB','OTHER')),
 digest bytea unique not null, expires timestamptz not null,
 primary key(owner,bank)
);
create table private.capture_inbox(
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid primary key default gen_random_uuid(),
 bank text not null, movement int not null, occurred timestamp not null,
 received timestamptz not null default now(), state text not null default 'pending',
 unique(owner,bank,occurred,movement)
);
create index capture_recent on private.capture_inbox(owner,received desc);
alter table private.capture_keys enable row level security;
alter table private.capture_inbox enable row level security;
revoke all on private.capture_keys,private.capture_inbox from public,anon,authenticated;

create function public.capture_pair(bank_code text, disconnect boolean) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); secret text;
begin
 if u is null or disconnect is null or (select read_only from private.controls where id) then raise exception 'unavailable'; end if;
 if disconnect then
  delete from private.capture_keys where owner=u and bank=bank_code;
  return 'revoked';
 end if;
 secret:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.capture_keys values(u,bank_code,sha256(convert_to(secret,'UTF8')),now()+interval '90 days')
 on conflict(owner,bank) do update set digest=excluded.digest,expires=excluded.expires;
 return secret;
end $$;

create function public.capture_receive(device_key text, signed_vnd text, local_time text) returns boolean
language plpgsql security definer set search_path='' as $$
declare k private.capture_keys; stamp timestamp; movement_value int;
begin
 if device_key is null or device_key !~ '^[a-f0-9]{64}$' or signed_vnd is null or signed_vnd !~ '^[+-][1-9][0-9]{0,8}$'
 or local_time is null or local_time !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$' then return false; end if;
 select * into k from private.capture_keys where digest=sha256(convert_to(device_key,'UTF8')) and expires>now() for update;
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

create function public.capture_list() returns jsonb
language sql security definer stable set search_path='' as $$
 select jsonb_build_object('banks',coalesce((select jsonb_agg(bank) from private.capture_keys where owner=auth.uid() and expires>now()),'[]'),
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'bank',bank,'amount',movement,'time',occurred,'state',state) order by received desc)
 from (select * from private.capture_inbox where owner=auth.uid() and received>=now()-interval '30 days' order by (state='pending') desc,received desc limit 200) i),'[]'))
$$;

-- Decision and ledger command commit together. Concurrent devices cannot book an item twice.
create function public.capture_decide(item_id uuid, decision text, details jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare i private.capture_inbox; stamp timestamptz:=now(); dest text; val jsonb; rid text:='capture-'||item_id;
begin
 if (select read_only from private.controls where id) then return false; end if;
 select * into i from private.capture_inbox where owner=auth.uid() and id=item_id for update;
 if not found then return false; end if;
 if decision='undo' and i.state in ('expenses','incomes') then
  perform public.apply_command_v2(gen_random_uuid(),jsonb_build_array(jsonb_build_object('table',i.state,'id',rid,'expectedRev',1,'after',null)));
  dest:='undone';
 elsif i.state<>'pending' then return false;
 elsif decision in ('skip','internal') then dest:=decision;
 elsif decision='save' then
  dest:=case when i.movement>0 then 'incomes' else 'expenses' end;
  val:=jsonb_build_object('id',rid,'rev',1,'created_at',stamp,'updated_at',stamp,'created_by','quick',
   'amount',abs(i.movement),'date',i.occurred::date,'text',details->>'text',
   case when i.movement>0 then 'source' else 'category' end,details->>'group');
  perform public.apply_command_v2(item_id,jsonb_build_array(jsonb_build_object('table',dest,'id',rid,'expectedRev',0,'after',val)));
 else return false; end if;
 update private.capture_inbox set state=dest where id=item_id;
 return true;
end $$;
revoke all on function public.capture_pair(text,boolean),public.capture_receive(text,text,text),public.capture_list(),public.capture_decide(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.capture_pair(text,boolean),public.capture_list(),public.capture_decide(uuid,text,jsonb) to authenticated;
grant execute on function public.capture_receive(text,text,text) to anon;
