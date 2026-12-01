-- Read-only evidence. Run only on the explicitly approved staging project after both migrations.
select version,name from supabase_migrations.schema_migrations
where version in ('202611300001','202611300002','202612010003') order by version;

select c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_read,
  not has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE') as direct_writes_revoked,
  not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') as anonymous_revoked
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('tasks','expenses','notes') order by c.relname;

select tablename,policyname,roles,cmd,qual from pg_policies
where schemaname='public' and tablename in ('tasks','expenses','notes') order by tablename,policyname;

select table_name,column_name,data_type from information_schema.columns
where table_schema='public' and table_name in ('tasks','expenses','notes') order by table_name,ordinal_position;

select p.proname,p.prosecdef as security_definer,p.proconfig as fixed_search_path,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute,
  not has_function_privilege('anon',p.oid,'EXECUTE') as anonymous_revoked
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('account_snapshot','apply_command','delete_my_account','report_sync_state') order by p.proname;

select id,read_only from private.controls;
-- Aggregate technical states only; no user content or credentials.
select code,count(*) as events,max(pending) as max_pending from private.technical_events
where created_at>now()-interval '1 hour' group by code order by code;
