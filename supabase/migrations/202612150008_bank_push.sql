set lock_timeout='5s';
create extension if not exists pg_net with schema extensions;

-- Deleting a login session also revokes this device's delivery capability.
create table private.bank_push (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users on delete cascade,
 login uuid not null references auth.sessions on delete cascade,
 endpoint text unique not null check (length(endpoint) <= 1800 and
   endpoint ~ '^https://(fcm[.]googleapis[.]com/(fcm/send|wp)|web[.]push[.]apple[.]com)/[A-Za-z0-9_:.=-]+$'),
 p256dh text not null check (p256dh ~ '^B[A-Za-z0-9_-]{86}$'),
 auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}$')
);
alter table private.bank_push enable row level security;
create index bank_push_owner on private.bank_push(owner);
create index bank_push_login on private.bank_push(login);
revoke all on private.bank_push from public,anon,authenticated;

create function public.bank_push_device(action text, device jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); sid uuid := (auth.jwt()->>'session_id')::uuid;
 target text := device->>'endpoint';
begin
 if u is null or not exists(select from auth.sessions where id=sid and user_id=u) then
   raise exception 'login required';
 end if;
 if action='enable' then
   perform pg_advisory_xact_lock(hashtext(u::text));
   if (select count(*) from private.bank_push where owner=u and endpoint<>target)>=10 then
     raise exception 'device limit';
   end if;
   insert into private.bank_push(owner,login,endpoint,p256dh,auth_key)
   values(u,sid,target,device#>>'{keys,p256dh}',device#>>'{keys,auth}')
   on conflict(endpoint) do update set login=sid, p256dh=excluded.p256dh,auth_key=excluded.auth_key,
     id=gen_random_uuid() where bank_push.owner=u;
   return found;
 elsif action='disable' then
   delete from private.bank_push where owner=u and endpoint=target;
   return true;
 elsif action='status' then
   return exists(select from private.bank_push where owner=u and login=sid and endpoint=target);
 end if;
 return false;
end $$;
revoke all on function public.bank_push_device from public,anon;
grant execute on function public.bank_push_device to authenticated;

-- Only a short-lived, single-use random ticket goes through the extension queue.
create table private.push_tickets (
 ticket uuid primary key default gen_random_uuid(),
 item_id uuid unique not null references private.capture_inbox(id) on delete cascade,
 created timestamptz not null default now()
);
alter table private.push_tickets enable row level security;
revoke all on private.push_tickets from public,anon,authenticated;

-- The worker can only resolve a recent pending row. No ledger fields leave Postgres.
create function public.bank_push_targets(item uuid) returns jsonb
language sql security definer set search_path='' as $$
 with claimed as (
   delete from private.push_tickets where ticket=item returning item_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'endpoint',d.endpoint,
   'keys',jsonb_build_object('auth',d.auth_key,'p256dh',d.p256dh))),'[]')
 from private.bank_push d join private.capture_inbox i using(owner)
 join auth.sessions s on s.id=d.login and s.user_id=d.owner
 where i.id=(select item_id from claimed) and i.state='pending' and i.received>now()-interval '5 minutes'
 and (s.not_after is null or s.not_after>now())
$$;
create function public.bank_push_expired(device_id uuid) returns void
language sql security definer set search_path='' as $$
 delete from private.bank_push where id=device_id
$$;
revoke all on function public.bank_push_targets,public.bank_push_expired from public,anon,authenticated;
grant execute on function public.bank_push_targets,public.bank_push_expired to service_role;

create function private.notify_bank_push() returns trigger
language plpgsql security definer set search_path='' as $$
declare hook text; token uuid;
begin
 if not exists(select from private.bank_push where owner=new.owner) then return new; end if;
 select decrypted_secret into hook from vault.decrypted_secrets where name='bank_push_hook';
 if hook is not null then
   delete from private.push_tickets where created<now()-interval '5 minutes';
   insert into private.push_tickets(item_id) values(new.id) returning ticket into token;
   perform net.http_post(
     url:='https://fcnosvzmzwtqlufpbelr.supabase.co/functions/v1/bank-push',
     headers:=jsonb_build_object('Content-Type','application/json','X-Push-Hook',
       encode(extensions.hmac(token::text,hook,'sha256'),'hex')),
     body:=jsonb_build_object('item',token),timeout_milliseconds:=20000);
 end if;
 return new;
exception when others then
 raise warning 'bank push enqueue failed';
 return new;
end $$;
revoke all on function private.notify_bank_push from public,anon,authenticated;
create trigger bank_push_after_insert after insert on private.capture_inbox
 for each row when (new.state='pending') execute function private.notify_bank_push();
