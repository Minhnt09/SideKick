set lock_timeout='5s';
-- Snapshot recipients, never secrets. Login revocation cascades through bank_push.
create table private.review_delivery(
 item_id uuid references private.capture_inbox on delete cascade,
 device uuid references private.bank_push on update cascade on delete cascade,
 login uuid references auth.sessions on delete cascade,
 job uuid, attempts int not null default 0, due timestamptz not null default now(),
 primary key(item_id,device)
);
alter table private.review_delivery enable row level security;
revoke all on private.review_delivery from public,anon,authenticated;
create index review_due on private.review_delivery(due);
create index review_job on private.review_delivery(job);

create function private.dispatch_review(subject uuid) returns void
language plpgsql security definer set search_path='' as $$
declare hook text; token uuid:=gen_random_uuid();
begin
 if not pg_try_advisory_xact_lock(hashtextextended(subject::text,1)) then return; end if;
 delete from private.review_delivery r where r.item_id=subject and
   (r.attempts>=5 or not exists(select from private.capture_inbox i
    join private.bank_push d using(owner) join auth.sessions s on s.id=d.login and s.user_id=d.owner
    where i.id=subject and i.state='pending' and i.received>now()-interval '1 hour'
    and d.id=r.device and d.login=r.login and (s.not_after is null or s.not_after>now())));
 delete from private.push_tickets where item_id=subject;
 update private.review_delivery set job=token,attempts=attempts+1,
   due=now()+make_interval(mins=>1<<attempts)
 where item_id=subject and due<=now();
 if not found then return; end if;
 begin
   select decrypted_secret into hook from vault.decrypted_secrets where name='bank_push_hook';
   if hook is null then return; end if;
   insert into private.push_tickets(ticket,item_id) values(token,subject);
   perform net.http_post(
     url:='https://fcnosvzmzwtqlufpbelr.supabase.co/functions/v1/bank-push',
     headers:=jsonb_build_object('Content-Type','application/json','X-Push-Hook',
       encode(extensions.hmac(token::text,hook,'sha256'),'hex')),
     body:=jsonb_build_object('item',token),timeout_milliseconds:=20000);
 exception when others then raise warning 'Review dispatch deferred';
 end;
end $$;
create or replace function private.notify_bank_push() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into private.review_delivery(item_id,device,login)
 select new.id,id,login from private.bank_push where owner=new.owner for key share;
 if found then
   begin
     perform private.dispatch_review(new.id);
   exception when others then raise warning 'Review queued for retry';
   end;
 end if;
 return new;
end $$;
drop trigger bank_push_after_insert on private.capture_inbox;
create trigger bank_push_after_insert after insert on private.capture_inbox
 for each row when (new.state='pending') execute function private.notify_bank_push();

create function private.retry_reviews() returns void
language plpgsql security definer set search_path='' as $$
declare subject uuid;
begin
 delete from private.push_tickets where created<now()-interval '5 minutes';
 for subject in select item_id from private.review_delivery where due<=now()
   group by item_id order by min(due) limit 100 loop
   begin
     perform private.dispatch_review(subject);
   exception when others then raise warning 'Review retry deferred';
   end;
 end loop;
end $$;
revoke all on function private.retry_reviews,private.dispatch_review from public,anon,authenticated;
select cron.schedule('sidekick-review-retry','* * * * *','select private.retry_reviews()');

create or replace function public.bank_push_targets(item uuid) returns jsonb
language sql security definer set search_path='' as $$
 with claimed as (
   delete from private.push_tickets where ticket=item and created>now()-interval '5 minutes' returning item_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('review',i.id,'id',d.id,'endpoint',d.endpoint,
   'keys',jsonb_build_object('auth',d.auth_key,'p256dh',d.p256dh))),'[]')
 from private.bank_push d join private.capture_inbox i using(owner)
 join private.review_delivery r on r.device=d.id and r.item_id=i.id and r.login=d.login and r.job=item
 join auth.sessions s on s.id=d.login and s.user_id=d.owner
 where i.id=(select item_id from claimed) and i.state='pending'
 and (s.not_after is null or s.not_after>now())
$$;
create or replace function public.record_push_result(job uuid,target uuid,result text) returns void
language sql security definer set search_path='' as $$
 delete from private.review_delivery r where r.job=$1 and r.device=target
 and result in ('accepted','expired','auth','invalid','rejected');
 update private.push_diagnostics set stage=result,updated=now()
 where ticket=job and stage='queued' and
 ((device=target and result in ('accepted','expired','auth','limited','provider','network','invalid','rejected'))
 or (target is null and result='skipped'))
$$;
