-- Preserve only the latest deletion of each account record. Both sync APIs
-- replace rows via DELETE + INSERT, so reinsertion clears the snapshot atomically.
set lock_timeout = '5s';
create table private.trash (
  token uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('tasks','expenses','incomes','notes','monthlyBudgets')),
  rid text not null,
  payload jsonb not null,
  removed timestamptz not null default statement_timestamp(),
  unique(owner,kind,rid)
);
alter table private.trash enable row level security;
revoke all on private.trash from public,anon,authenticated;
create index trash_account_page on private.trash(owner,removed desc,token desc);
create index trash_expiry on private.trash(removed);

create function private.track_trash() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    delete from private.trash where owner=new.user_id and kind=tg_table_name and rid=new.id;
  elsif old.user_id=auth.uid() and exists(select 1 from auth.users where id=old.user_id) then
    insert into private.trash(owner,kind,rid,payload)
    values(old.user_id,tg_table_name,old.id,to_jsonb(old)-'user_id')
    on conflict(owner,kind,rid) do update set token=excluded.token,
      payload=excluded.payload, removed=excluded.removed;
  end if;
  return null;
end $$;
revoke all on function private.track_trash() from public,anon,authenticated;
do $$
declare t text;
begin
  foreach t in array array['tasks','expenses','incomes','notes','monthlyBudgets'] loop
    execute format('create trigger track_trash after insert or delete on public.%I for each row execute function private.track_trash()',t);
  end loop;
end $$;

create function public.trash_list(before_time timestamptz default null, before_token uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'token',token,'kind',kind,'row',payload,'at',removed,'expires',removed+interval '720 hours'
  ) order by removed desc,token desc),'[]'::jsonb)
  from (
    select * from private.trash
    where owner=auth.uid() and removed>statement_timestamp()-interval '720 hours'
      and (before_time is null or (removed,token)<(before_time,before_token))
    order by removed desc,token desc limit 25
  ) page
$$;

create function public.trash_restore(item uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); entry private.trash; restored jsonb;
begin
  if u is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  select * into entry from private.trash where owner=u and token=item
    and removed>clock_timestamp()-interval '720 hours' for update;
  if not found then return false; end if;
  restored:=entry.payload || jsonb_build_object('rev',(entry.payload->>'rev')::integer+1,
    'updated_at',clock_timestamp());
  -- Reuse the revision checks, read-only control, rate limit and account cursor.
  perform public.apply_command_v2(gen_random_uuid(),jsonb_build_array(jsonb_build_object(
    'table',entry.kind,'id',entry.rid,'expectedRev',0,'after',restored)));
  return true;
end $$;
revoke all on function public.trash_list(timestamptz,uuid),public.trash_restore(uuid) from public,anon;
grant execute on function public.trash_list(timestamptz,uuid),public.trash_restore(uuid) to authenticated;

-- Read and restore enforce the exact cutoff independently of maintenance.
create extension if not exists pg_cron;
select cron.schedule('sidekick-expire-trash','17 * * * *',
  $$delete from private.trash where removed<=now()-interval '720 hours'$$);
