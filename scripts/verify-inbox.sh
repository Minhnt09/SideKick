#!/usr/bin/env bash
# Standalone PostgreSQL acceptance. Never connect to an existing database.
set -euo pipefail
cd "$(dirname "$0")/.."
image=public.ecr.aws/supabase/postgres:17.12.0.002
container=$(docker run -d --network none -e POSTGRES_PASSWORD="$(openssl rand -hex 24)" "$image" postgres \
  -c shared_preload_libraries=pg_cron,pg_net,pgsodium,supabase_vault -c cron.database_name=postgres)
trap 'docker rm -fv "$container" >/dev/null' EXIT
sql() {
  docker exec -i "$container" psql -Xq -v ON_ERROR_STOP=1 -U supabase_admin -d postgres "$@"
}
for attempt in {1..45}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U supabase_admin -d postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
# The isolated image has no GoTrue server. Supply only the used session columns and claim readers.
sql <<'SQL'
create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
create or replace function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
SQL
for file in supabase/migrations/*.sql; do
  echo "Applying $file"
  sql -1 <"$file"
  if [[ "$file" == *0015_smart.sql ]]; then
    sql <<'SQL'
insert into auth.users(id) values('11111111-1111-4111-8111-111111111111');
insert into private.capture_inbox(owner,bank,occurred,movement,smart_reason,state)
values('11111111-1111-4111-8111-111111111111','TCB',now(),-123,'matching','pending'),
('11111111-1111-4111-8111-111111111111','TCB',now(),-234,'auto','expenses');
SQL
  fi
done
sql <<'SQL'
do $$begin
 assert exists(select from private.capture_inbox where movement=-234 and state='expenses' and smart_reason='auto');
 assert exists(select from private.capture_inbox where movement=-123 and state='pending' and smart_reason='suggested');
 assert not exists(select from public.expenses);
end $$;
SQL
for test in review bank-push tcb receipts trash; do
  echo "Checking $test"
  sql <"supabase/verification/$test.sql"
done
# Race independent client connections against the same event and then the same decision.
echo 'Checking concurrent submissions and approvals'
sql <<'SQL'
insert into private.capture_keys(owner,bank,digest,expires)
 values('11111111-1111-4111-8111-111111111111','AUTO',sha256(convert_to(repeat('e',64),'UTF8')),now()+interval '1 day');
create table private.fixture_clock as select to_char(timezone('Asia/Ho_Chi_Minh',now()),'YYYY-MM-DD"T"HH24:MI:SS') as stamp;
SQL
submit() {
  sql <<'SQL'
do $$begin
 assert public.capture_event(repeat('f',64),repeat('e',64),'MB Bank','-51515',(select stamp from private.fixture_clock),'-');
end $$;
SQL
}
approve() {
  sql <<'SQL'
begin;
set local request.jwt.claims='{"sub":"11111111-1111-4111-8111-111111111111"}';
select public.capture_decide((select id from private.capture_inbox where event_key=repeat('f',64)),
 'save','{"text":"Test","group":"food"}');
commit;
SQL
}
submit & first=$!
submit
wait "$first"
sql -c 'do $$begin assert (select count(*)=1 from private.capture_inbox where movement=-51515); assert not exists(select from public.expenses); end $$;'
approve & first=$!
approve
wait "$first"
sql -c 'do $$begin assert (select count(*)=1 from public.expenses where amount=51515); end $$;'
