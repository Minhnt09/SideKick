import datetime as dt
import importlib.util
from pathlib import Path
import unittest
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('daily', Path(__file__).resolve().parents[2] / 'scripts/backup/daily.py')
daily = importlib.util.module_from_spec(spec)
spec.loader.exec_module(daily)


class Store:
    def __init__(self, keys, fail=None):
        self.objects = set(keys)
        self.deleted = []
        self.uploads = []
        self.fail = fail

    def keys(self, _prefix):
        return list(self.objects)

    def upload_verified(self, _source, key):
        if self.fail and self.fail in key:
            raise RuntimeError('Upload/checksum failed')
        self.objects.add(key)
        self.uploads.append(key)

    def delete(self, key):
        self.deleted.append(key)
        self.objects.remove(key)


class BackupTests(unittest.TestCase):
    def test_retention_and_weekly_first_snapshot(self):
        keys = [f'app/daily/2026-11-{day:02}.dump' for day in range(1, 30)]
        keys += [f'app/weekly/2026-W{week:02}.dump' for week in range(40, 49)]
        keys += ['other/daily/2020-01-01.dump', 'app/daily/README']
        store = Store(keys)
        daily.publish(store, Path('unused'), 'app', dt.date(2026, 12, 2))
        self.assertEqual(len([k for k in store.objects if k.startswith('app/daily/') and k.endswith('.dump')]), 7)
        self.assertEqual(len([k for k in store.objects if k.startswith('app/weekly/')]), 4)
        self.assertIn('other/daily/2020-01-01.dump', store.objects)
        self.assertIn('app/daily/README', store.objects)
        daily.publish(store, Path('unused'), 'app', dt.date(2026, 12, 3))
        self.assertEqual(store.uploads.count('app/weekly/2026-W49.dump'), 1)

    def test_failure_does_not_prune(self):
        for failing in ['daily', 'weekly']:
            store = Store([f'app/daily/2026-11-{d:02}.dump' for d in range(1, 20)], failing)
            with self.assertRaises(RuntimeError):
                daily.publish(store, Path('unused'), 'app', dt.date(2026, 12, 2))
            self.assertEqual(store.deleted, [])

    def test_iso_year_boundary(self):
        store = Store([])
        daily.publish(store, Path('unused'), 'app', dt.date(2027, 1, 1))
        self.assertIn('app/weekly/2026-W53.dump', store.objects)

    def test_uploaded_bytes_are_checked_by_downloading(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'source.dump'
            source.write_bytes(b'valid archive')
            store = daily.R2('https://account.r2.cloudflarestorage.com', 'backup-bucket')
            def transfer(*args):
                if str(args[2]).startswith('s3://'):
                    Path(args[3]).write_bytes(b'corrupted download')
                return b''
            with patch.object(store, 'run', side_effect=transfer):
                with self.assertRaisesRegex(RuntimeError, 'checksum mismatch'):
                    store.upload_verified(source, 'app/daily/2026-12-02.dump')

    def test_connection_secrets_are_environment_only(self):
        env = daily.database_env('postgresql://postgres.ref:p%40ss@host.example:5432/postgres')
        self.assertEqual(env['PGPASSWORD'], 'p@ss')
        self.assertEqual(env['PGSSLMODE'], 'require')
        with self.assertRaises(ValueError):
            daily.database_env('postgresql://postgres:pass@host:6543/postgres')


if __name__ == '__main__':
    unittest.main()
