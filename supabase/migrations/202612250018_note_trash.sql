-- Purge only the exact note deletions reviewed by the signed-in owner.
-- A concurrent restore + deletion has a different token.
set lock_timeout = '5s';
create function public.note_trash_purge(items uuid[]) returns integer
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); affected integer;
begin
  if u is null then raise exception 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if (select read_only from private.controls where id) then
    raise exception 'read_only' using errcode='55000';
  end if;
  delete from private.trash where owner=u and kind='notes' and token=any(items);
  get diagnostics affected = row_count;
  return affected;
end $$;
revoke all on function public.note_trash_purge(uuid[]) from public,anon;
grant execute on function public.note_trash_purge(uuid[]) to authenticated;
