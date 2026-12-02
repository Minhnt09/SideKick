#!/usr/bin/env python3
"""One consistent PostgreSQL snapshot; verified R2 upload before retention."""
import datetime as dt
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import unquote, urlparse
import json


def command(args, env=None):
    # Never echo subprocess output: connection details/data may appear in errors.
    result = subprocess.run(args, env=env, capture_output=True, check=False)
    if result.returncode:
        raise RuntimeError(f'{Path(args[0]).name} failed (exit {result.returncode}); check credentials, network and server/client versions')
    return result.stdout


def database_env(url):
    parsed = urlparse(url)
    if parsed.scheme not in ('postgres', 'postgresql') or not parsed.hostname or not parsed.password:
        raise ValueError('SUPABASE_DB_URL must be a PostgreSQL connection string with password')
    if parsed.port == 6543:
        raise ValueError('Use direct connection or session pooler port 5432, not transaction pooler')
    return {**os.environ, 'PGHOST': parsed.hostname, 'PGPORT': str(parsed.port or 5432),
            'PGUSER': unquote(parsed.username or 'postgres'), 'PGPASSWORD': unquote(parsed.password),
            'PGDATABASE': unquote(parsed.path.lstrip('/') or 'postgres'),
            'PGSSLMODE': 'require', 'PGCONNECT_TIMEOUT': '30'}


def expired(keys, prefix, kind, keep):
    pattern = re.escape(f'{prefix}/{kind}/') + (r'\d{4}-\d{2}-\d{2}' if kind == 'daily' else r'\d{4}-W\d{2}') + r'\.dump'
    matching = sorted(key for key in keys if re.fullmatch(pattern, key))
    return matching[:-keep]


class R2:
    def __init__(self, endpoint, bucket):
        parsed = urlparse(endpoint)
        if parsed.scheme != 'https' or not parsed.hostname or not parsed.hostname.endswith('.r2.cloudflarestorage.com'):
            raise ValueError('R2_ENDPOINT must be an HTTPS Cloudflare R2 S3 endpoint')
        if not re.fullmatch(r'[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]', bucket):
            raise ValueError('Invalid R2_BUCKET')
        self.endpoint, self.bucket = endpoint, bucket

    def run(self, *args):
        return command(['aws', '--endpoint-url', self.endpoint, '--region', 'auto', *args])

    def keys(self, prefix):
        # AWS CLI automatically follows ListObjectsV2 pagination.
        result = json.loads(self.run('s3api', 'list-objects-v2', '--bucket', self.bucket, '--prefix', prefix + '/', '--output', 'json'))
        return [item['Key'] for item in result.get('Contents', [])]

    def upload_verified(self, source, key):
        uri = f's3://{self.bucket}/{key}'
        self.run('s3', 'cp', str(source), uri, '--only-show-errors')
        with tempfile.TemporaryDirectory() as directory:
            restored = Path(directory) / 'verify.dump'
            self.run('s3', 'cp', uri, str(restored), '--only-show-errors')
            if digest(source) != digest(restored):
                raise RuntimeError('R2 download checksum mismatch; retention has not run')

    def delete(self, key):
        self.run('s3api', 'delete-object', '--bucket', self.bucket, '--key', key)


def digest(path):
    with open(path, 'rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def publish(store, source, prefix, today):
    day = today.isoformat()
    year, week, _ = today.isocalendar()
    weekly = f'{prefix}/weekly/{year}-W{week:02}.dump'
    store.upload_verified(source, f'{prefix}/daily/{day}.dump')
    keys = store.keys(prefix)
    if weekly not in keys:
        store.upload_verified(source, weekly)
    # Preserve the first successful snapshot each ISO week. Failed days never age
    # older backups out: keep the last 7 successful days and 4 successful weeks.
    keys = store.keys(prefix)
    for kind, keep in [('daily', 7), ('weekly', 4)]:
        for key in expired(keys, prefix, kind, keep):
            store.delete(key)


def main():
    os.umask(0o077)
    required = ['SUPABASE_DB_URL', 'R2_ENDPOINT', 'R2_BUCKET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']
    for key in required:
        if not os.environ.get(key):
            raise ValueError(f'Missing GitHub Secret: {key}')
    prefix = os.environ.get('BACKUP_PREFIX', 'sidekick-production').strip('/')
    if not re.fullmatch(r'[a-zA-Z0-9_-]+', prefix):
        raise ValueError('BACKUP_PREFIX must be a single safe, project-specific directory')
    store = R2(os.environ['R2_ENDPOINT'], os.environ['R2_BUCKET'])
    with tempfile.TemporaryDirectory(prefix='sidekick-backup-') as directory:
        archive = Path(directory) / 'backup.dump'
        command(['pg_dump', '--format=custom', '--schema=public', '--schema=private',
                 '--schema=auth', '--schema=extensions', '--lock-wait-timeout=60s',
                 '--file=' + str(archive)], env=database_env(os.environ['SUPABASE_DB_URL']))
        listing = command(['pg_restore', '--list', str(archive)]).decode()
        for table in ['public tasks', 'public expenses', 'public notes', 'auth users', 'private commands', 'private versions']:
            if 'TABLE DATA ' + table + ' ' not in listing:
                raise RuntimeError('Archive missing required table: ' + table)
        # Read and decompress all archive entries, not just its table of contents.
        command(['pg_restore', '--file=/dev/null', str(archive)])
        publish(store, archive, prefix, dt.datetime.now(dt.timezone.utc).date())
        print('Backup verified on R2; retained last 7 successful daily and 4 weekly snapshots.')


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, ValueError) as error:
        raise SystemExit(str(error)) from None
