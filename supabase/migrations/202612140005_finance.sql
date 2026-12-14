-- Additive upgrade. Both APIs share the command ledger, cursor and per-user lock.
set lock_timeout = '5s';
set statement_timeout = '60s';
create table public.incomes (
 user_id uuid not null references auth.users(id) on delete cascade,
 id text not null check(length(id) between 1 and 512),
 created_at timestamptz not null, updated_at timestamptz not null,
 rev integer not null check(rev>0),
 date date not null check(date between date '0001-01-01' and date '9999-12-31'),
 text text not null check(length(btrim(text)) between 1 and 120),
 amount integer not null check(amount between 1 and 999999999),
 source text not null check(source in ('salary','bonus','business','gift','other')),
 created_by text not null check(created_by in ('manual','quick')),
 primary key(user_id,id)
);
create index incomes_calendar on public.incomes(user_id,date);
create table public."monthlyBudgets" (
 user_id uuid not null references auth.users(id) on delete cascade,
 id text not null check(id ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and left(id,4)<>'0000'),
 created_at timestamptz not null, updated_at timestamptz not null,
 rev integer not null check(rev>0),
 cap integer not null check(cap between 0 and 999999999),
 primary key(user_id,id)
);
alter table public.incomes enable row level security;
alter table public."monthlyBudgets" enable row level security;
create policy own_incomes on public.incomes for select to authenticated using(user_id=(select auth.uid()));
create policy own_budgets on public."monthlyBudgets" for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.incomes,public."monthlyBudgets" from public,anon,authenticated;
grant select on public.incomes,public."monthlyBudgets" to authenticated;

create or replace function public.apply_command_v2(command_id uuid, changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid(); c jsonb; t text; rid text; old jsonb; value jsonb;
  receipt private.commands; version integer; expected integer; seen text[] := '{}';
begin
  if u is null or not exists(select 1 from auth.users where id=u) then
    raise exception 'authentication_required' using errcode='28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  select * into receipt from private.commands where user_id=u and id=command_id;
  if found then
    if receipt.request_hash <> pg_catalog.sha256(pg_catalog.convert_to(changes::text,'UTF8')) then raise exception 'command_id_reused' using errcode='22023'; end if;
    return receipt.result;
  end if;
  if (select read_only from private.controls where id=true) then
    raise exception 'read_only' using errcode='55000';
  end if;
  if (select count(*) from private.commands where user_id=u and created_at > now()-interval '1 minute') >= 120 then
    raise exception 'rate_limited' using errcode='54000';
  end if;
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes) not between 1 and 2000
    or octet_length(changes::text)>10000000 then raise exception 'invalid_batch' using errcode='22023'; end if;
  for c in select * from jsonb_array_elements(changes) loop
    if c - array['table','id','expectedRev','after'] <> '{}'::jsonb then
      raise exception 'invalid_change_fields' using errcode='22023';
    end if;
    t := c->>'table'; rid := c->>'id'; expected := (c->>'expectedRev')::integer;
    if t is null or t not in ('tasks','expenses','notes','incomes','monthlyBudgets') or rid is null or expected is null or expected<0 then
      raise exception 'invalid_change' using errcode='22023';
    end if;
    if (t||':'||rid) = any(seen) then raise exception 'duplicate_change' using errcode='22023'; end if;
    seen := array_append(seen,t||':'||rid);
    execute format('select to_jsonb(r) from public.%I r where user_id=$1 and id=$2',t) into old using u,rid;
    if coalesce((old->>'rev')::integer,0) <> expected then
      raise exception 'revision_conflict' using errcode='40001';
    end if;
    select rev into version from private.versions where user_id=u and table_name=t and id=rid;
    value := c->'after';
    if value is null or value='null'::jsonb then
      if old is null then raise exception 'revision_conflict' using errcode='40001'; end if;
      execute format('delete from public.%I where user_id=$1 and id=$2',t) using u,rid;
      version := (old->>'rev')::integer;
    else
      if value ? 'user_id' or value->>'id' is distinct from rid then
        raise exception 'owner_or_id_override' using errcode='42501';
      end if;
      if (value->>'rev')::integer <= coalesce(version,0) or
         (old is not null and (value->>'rev')::integer <> expected+1) then
        raise exception 'revision_conflict' using errcode='40001';
      end if;
      value := value || jsonb_build_object('user_id',u);
      if old is not null then value := value || jsonb_build_object('created_at',old->'created_at'); end if;
      -- Replace full record; populate_record enforces SQL types and table constraints.
      execute format('delete from public.%I where user_id=$1 and id=$2',t) using u,rid;
      execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I,$1)',t,t) using value;
      version := (value->>'rev')::integer;
    end if;
    insert into private.versions values(u,t,rid,version)
      on conflict(user_id,table_name,id) do update set rev=excluded.rev;
  end loop;
  insert into private.commands(user_id,id,request_hash,result)
    values(u,command_id,pg_catalog.sha256(pg_catalog.convert_to(changes::text,'UTF8')),'{"ok":true}');
  insert into private.account_state(user_id,cursor) values(u,1)
    on conflict(user_id) do update set cursor=private.account_state.cursor+1;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function public.account_snapshot_v2() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); result jsonb;
begin
  if u is null or not exists(select 1 from auth.users where id=u) then
    raise exception 'authentication_required' using errcode='28000';
  end if;
  select jsonb_build_object(
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)-'user_id') from public.tasks t where user_id=u),'[]'::jsonb),
    'expenses',coalesce((select jsonb_agg(to_jsonb(e)-'user_id') from public.expenses e where user_id=u),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(to_jsonb(n)-'user_id') from public.notes n where user_id=u),'[]'::jsonb),
    'incomes',coalesce((select jsonb_agg(to_jsonb(i)-'user_id') from public.incomes i where user_id=u),'[]'::jsonb),
    'monthlyBudgets',coalesce((select jsonb_agg(to_jsonb(b)-'user_id') from public."monthlyBudgets" b where user_id=u),'[]'::jsonb),
    'versions',coalesce((select jsonb_agg(jsonb_build_object('table',table_name,'id',id,'rev',rev)) from private.versions where user_id=u),'[]'::jsonb),
    'cursor',coalesce((select cursor from private.account_state where user_id=u),0)::text,
    'readOnly',(select read_only from private.controls where id=true)
  ) into result;
  return result;
end $$;


create or replace function public.account_snapshot() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); result jsonb;
begin
  if u is null or not exists(select 1 from auth.users where id=u) then
    raise exception 'authentication_required' using errcode='28000';
  end if;
  select jsonb_build_object(
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)-'user_id') from public.tasks t where user_id=u),'[]'::jsonb),
    'expenses',coalesce((select jsonb_agg(to_jsonb(e)-'user_id') from public.expenses e where user_id=u),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(to_jsonb(n)-'user_id') from public.notes n where user_id=u),'[]'::jsonb),
    'versions',coalesce((select jsonb_agg(jsonb_build_object('table',table_name,'id',id,'rev',rev)) from private.versions where user_id=u and table_name in ('tasks','notes','expenses')),'[]'::jsonb),
    'cursor',coalesce((select cursor from private.account_state where user_id=u),0)::text,
    'readOnly',(select read_only from private.controls where id=true)
  ) into result;
  return result;
end $$;



revoke all on function public.account_snapshot_v2(), public.apply_command_v2(uuid,jsonb) from public,anon;
grant execute on function public.account_snapshot_v2(), public.apply_command_v2(uuid,jsonb) to authenticated;
reset lock_timeout;
reset statement_timeout;
