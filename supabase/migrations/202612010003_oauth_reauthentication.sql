-- Accept a recent provider authentication, never a refreshed session alone.
-- Google identities are checked server-side; frontend flags grant no deletion rights.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
    where (method->>'timestamp')::bigint between
      extract(epoch from now()-interval '5 minutes') and extract(epoch from now()+interval '30 seconds')
      and (
        method->>'method'='password'
        or (method->>'method'='oauth' and exists (
          select 1 from auth.identities i where i.user_id=u and i.provider='google'
        ))
      )
  ) then raise exception 'reauthentication_required' using errcode='28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  delete from auth.users where id=u;
end $$;
