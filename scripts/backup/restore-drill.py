#!/usr/bin/env python3
"""Restore a trusted archive into a disposable DB on the local Supabase cluster."""
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import uuid
from urllib.parse import urlparse

spec = importlib.util.spec_from_file_location('daily', Path(__file__).with_name('daily.py'))
daily = importlib.util.module_from_spec(spec)
spec.loader.exec_module(daily)


def main():
    if len(sys.argv) != 2 or not Path(sys.argv[1]).is_file():
        raise ValueError('Usage: python3 scripts/backup/restore-drill.py /path/to/trusted-backup.dump')
    local = json.loads(daily.command(['npx', 'supabase', 'status', '-o', 'json']))
    if urlparse(local['DB_URL']).hostname not in ('127.0.0.1', 'localhost'):
        raise ValueError('Restore drill accepts local Supabase only')
    env = daily.database_env(local['DB_URL'])
    env['PGSSLMODE'] = 'prefer'  # Local Docker cluster may have no TLS.
    name = 'sidekick_drill_' + uuid.uuid4().hex
    target = {**env, 'PGDATABASE': name}

    def sql(query, connection):
        return daily.command(['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', query], env=connection).decode().strip()

    created = False
    try:
        sql('CREATE DATABASE ' + name, env)
        created = True
        sql('DROP SCHEMA public', target)
        listing = daily.command(['pg_restore', '--list', str(Path(sys.argv[1]).resolve())]).decode()
        with tempfile.TemporaryDirectory(prefix='sidekick-drill-') as directory:
            toc = Path(directory) / 'restore.list'
            # Hosted default ACL owners are platform roles. Table/RPC ACL and RLS
            # remain in the archive and are restored and checked below.
            toc.write_text('\n'.join(line for line in listing.splitlines() if 'DEFAULT ACL' not in line))
            daily.command(['pg_restore', '--dbname=' + name, '--use-list=' + str(toc),
                           '--no-owner', '--exit-on-error', str(Path(sys.argv[1]).resolve())], env=target)
        counts = {}
        for table in ['auth.users', 'public.tasks', 'public.expenses', 'public.notes', 'private.commands', 'private.versions']:
            counts[table] = int(sql('SELECT count(*) FROM ' + table, target))
        for table in ['tasks', 'expenses', 'notes']:
            if sql("SELECT relrowsecurity FROM pg_class WHERE oid='public." + table + "'::regclass", target) != 't':
                raise RuntimeError('Restored RLS is disabled: ' + table)
            owner = sql('SELECT user_id FROM public.' + table + ' LIMIT 1', target)
            if owner:
                owner = str(uuid.UUID(owner))
                expected = sql("SELECT count(*) FROM public." + table + " WHERE user_id='" + owner + "'", target)
                visible = sql("SET ROLE authenticated; SET request.jwt.claim.sub='" + owner + "'; SELECT count(*) FROM public." + table, target)
                if visible != expected:
                    raise RuntimeError('Restored owner access is incorrect: ' + table)
            absent = str(uuid.uuid4())
            result = sql("SET ROLE authenticated; SET request.jwt.claim.sub='" + absent + "'; SELECT count(*) FROM public." + table, target)
            if result != '0':
                raise RuntimeError('Restored RLS leaked rows: ' + table)
        print(json.dumps({'result': 'restored', 'rowCounts': counts, 'rlsIsolation': 'passed',
                          'sha256': daily.digest(sys.argv[1]), 'target': 'disposable-local-database'}, indent=2))
    finally:
        if created:
            sql('DROP DATABASE ' + name + ' WITH (FORCE)', env)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, ValueError) as error:
        raise SystemExit(str(error)) from None
