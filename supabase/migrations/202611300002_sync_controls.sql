-- Expose deletion revisions so an explicitly approved recreation can advance them.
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
    'versions',coalesce((select jsonb_agg(jsonb_build_object('table',table_name,'id',id,'rev',rev)) from private.versions where user_id=u),'[]'::jsonb),
    'readOnly',(select read_only from private.controls where id=true)
  ) into result;
  return result;
end $$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
    where method->>'method'='password' and (method->>'timestamp')::bigint >= extract(epoch from now()-interval '5 minutes')
  ) then raise exception 'reauthentication_required' using errcode='28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  delete from auth.users where id=u;
end $$;

-- No note text, email, URL, token or request body may be submitted to telemetry.
create table private.technical_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  code text not null check(code in ('local','syncing','synced','conflict','auth','readonly','error')),
  pending integer not null check(pending between 0 and 100000)
);
create index events_recent on private.technical_events(user_id,created_at);
revoke all on private.technical_events from public,anon,authenticated;
create function public.report_sync_state(code text, pending integer) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  -- Best effort and bounded: never impede the data path.
  if u is null or not exists(select 1 from auth.users where id=u) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,1));
  if (select count(*) from private.technical_events e where e.user_id=u and e.created_at>now()-interval '1 hour')>=120 then return; end if;
  insert into private.technical_events(user_id,code,pending) values(u,code,pending);
end $$;
revoke all on function public.report_sync_state(text,integer) from public,anon;
grant execute on function public.report_sync_state(text,integer) to authenticated;
