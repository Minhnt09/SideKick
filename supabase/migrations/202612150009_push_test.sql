set lock_timeout='5s';
-- A test never creates an inbox row. Limit scheduling across devices per account.
create table private.push_tests (
 owner uuid primary key references auth.users on delete cascade,
 device_id uuid not null,
 token uuid unique,
 due timestamptz not null
);
alter table private.push_tests enable row level security;
revoke all on private.push_tests from public,anon,authenticated;

create function public.schedule_push_test(endpoint_url text) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); target uuid; ticket uuid:=gen_random_uuid(); hook text;
begin
 select id into target from private.bank_push
 where owner=u and login=(auth.jwt()->>'session_id')::uuid and endpoint=endpoint_url;
 if target is null then return false; end if;
 select decrypted_secret into hook from vault.decrypted_secrets where name='bank_push_hook';
 if hook is null then raise exception 'Push unavailable'; end if;
 insert into private.push_tests values(u,target,ticket,now()+interval '30 seconds')
 on conflict(owner) do update set device_id=target, token=ticket, due=excluded.due
 where push_tests.due<now()-interval '30 seconds';
 if not found then return false; end if;
 perform net.http_post(
   url:='https://fcnosvzmzwtqlufpbelr.supabase.co/functions/v1/bank-push',
   headers:=jsonb_build_object('Content-Type','application/json','X-Push-Hook',
     encode(extensions.hmac('test:'||ticket::text,hook,'sha256'),'hex')),
   body:=jsonb_build_object('item',ticket,'test',true),timeout_milliseconds:=55000);
 return true;
end $$;
revoke all on function public.schedule_push_test from public,anon;
grant execute on function public.schedule_push_test to authenticated;

-- Resolve the device only at send time. Disabling, rotating or signing out cancels delivery.
create function public.claim_push_test(item uuid) returns jsonb
language sql security definer set search_path='' as $$
 with claimed as (
  update private.push_tests set token=null
  where token=item and due<=now() and due>now()-interval '1 minute'
  returning owner,device_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'endpoint',d.endpoint,
   'keys',jsonb_build_object('auth',d.auth_key,'p256dh',d.p256dh))),'[]')
 from claimed c join private.bank_push d on d.owner=c.owner and d.id=c.device_id
 join auth.sessions s on s.id=d.login and s.user_id=d.owner
 where s.not_after is null or s.not_after>now()
$$;
revoke all on function public.claim_push_test from public,anon,authenticated;
grant execute on function public.claim_push_test to service_role;
