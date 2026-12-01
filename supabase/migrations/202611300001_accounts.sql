-- All writes are atomic RPCs; the browser never supplies an owner.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.tasks (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 512),
  created_at timestamptz not null, updated_at timestamptz not null,
  rev integer not null check (rev > 0),
  title text not null check (length(btrim(title)) between 1 and 120),
  date date, start integer, "end" integer,
  status text not null check (status in ('todo','done')),
  color text not null check (color in ('blue','green','orange','purple','cyan','slate')),
  description text check (length(description) <= 2000),
  created_by text not null check (created_by in ('manual','quick')),
  primary key (user_id,id),
  check ((date is null and start is null and "end" is null) or
    (date is not null and start is not null and "end" is not null and
      start between 0 and 1439 and "end" between 1 and 1440 and "end" > start))
);
create table public.expenses (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 512),
  created_at timestamptz not null, updated_at timestamptz not null,
  rev integer not null check (rev > 0),
  date date not null, text text not null check (length(btrim(text)) between 1 and 120),
  amount integer not null check (amount between 1 and 999999999),
  category text not null check (category in ('food','transport','shopping','bills','fun','health','other')),
  created_by text not null check (created_by in ('manual','quick')),
  primary key (user_id,id)
);
create table public.notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 512),
  created_at timestamptz not null, updated_at timestamptz not null,
  rev integer not null check (rev > 0),
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(body) <= 50000),
  primary key (user_id,id)
);
create index tasks_calendar on public.tasks(user_id,date,status);
create index expenses_calendar on public.expenses(user_id,date);
create index notes_recent on public.notes(user_id,updated_at);

alter table public.tasks enable row level security;
alter table public.expenses enable row level security;
alter table public.notes enable row level security;
create policy own_tasks on public.tasks for select to authenticated using (user_id = (select auth.uid()));
create policy own_expenses on public.expenses for select to authenticated using (user_id = (select auth.uid()));
create policy own_notes on public.notes for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.tasks, public.expenses, public.notes from anon, authenticated;
grant select on public.tasks, public.expenses, public.notes to authenticated;

create table private.commands (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null, request jsonb not null, result jsonb not null,
  created_at timestamptz not null default now(), primary key(user_id,id)
);
create index commands_rate on private.commands(user_id,created_at);
-- Retain deletion revisions to prevent stale undo/recreation from reusing a version.
create table private.versions (
  user_id uuid not null references auth.users(id) on delete cascade,
  table_name text not null, id text not null, rev integer not null,
  primary key(user_id,table_name,id)
);
create table private.controls (id boolean primary key default true check(id), read_only boolean not null default false);
insert into private.controls values(true,false);
revoke all on all tables in schema private from public, anon, authenticated;

create function public.account_snapshot() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); result jsonb;
begin
  if u is null or not exists(select 1 from auth.users where id=u) then
    raise exception 'authentication_required' using errcode='28000';
  end if;
  -- One SQL statement gives a consistent snapshot across the three tables.
  select jsonb_build_object(
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)-'user_id') from public.tasks t where user_id=u),'[]'::jsonb),
    'expenses',coalesce((select jsonb_agg(to_jsonb(e)-'user_id') from public.expenses e where user_id=u),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(to_jsonb(n)-'user_id') from public.notes n where user_id=u),'[]'::jsonb),
    'readOnly',(select read_only from private.controls where id=true)
  ) into result;
  return result;
end $$;

create function public.apply_command(command_id uuid, changes jsonb) returns jsonb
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
    if receipt.request <> changes then raise exception 'command_id_reused' using errcode='22023'; end if;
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
    if t is null or t not in ('tasks','expenses','notes') or rid is null or expected is null or expected<0 then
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
  insert into private.commands(user_id,id,request,result) values(u,command_id,changes,'{"ok":true}');
  return '{"ok":true}'::jsonb;
end $$;

-- Auth JWTs can outlive deletion; every RPC checks auth.users and RLS sees no rows.
-- A fresh password sign-in is required, not merely possession of an old session.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); issued bigint := (auth.jwt()->>'iat')::bigint;
begin
  if u is null or issued is null or to_timestamp(issued)<now()-interval '5 minutes' then
    raise exception 'reauthentication_required' using errcode='28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  delete from auth.users where id=u;
end $$;

revoke all on function public.account_snapshot(), public.apply_command(uuid,jsonb), public.delete_my_account() from public,anon;
grant execute on function public.account_snapshot(), public.apply_command(uuid,jsonb), public.delete_my_account() to authenticated;
