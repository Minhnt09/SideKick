import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { summarizeHealth } from './staging/health.mjs';
import { deliverHealthOnce } from './staging/health-delivery.mjs';
const ref = 'fcnosvzmzwtqlufpbelr';
if (readFileSync('supabase/.temp/project-ref', 'utf8').trim() !== ref)
  throw Error('Wrong linked project');
let rows;
try {
  rows = JSON.parse(
    execFileSync(
      'npx',
      [
        'supabase',
        'db',
        'query',
        '--remote=' + ref,
        '--read-only',
        "select code,count(*)::int as count,max(pending)::int as pending from private.technical_events where created_at>now()-interval '10 minutes' and code in ('auth','error','conflict','readonly') group by code order by code",
        '-o',
        'json',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
  ).rows;
} catch {
  throw Error('Cannot read staging technical counters');
}
let authService;
try {
  const entries = JSON.parse(
    execFileSync(
      'npx',
      [
        'supabase',
        'logs',
        '--remote=' + ref,
        '--service',
        'auth',
        '--level',
        'error',
        '--level',
        'warn',
        '--since',
        '10m',
        '--limit',
        '1000',
        '--output-format',
        'json',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8e6 },
    ),
  );
  if (!Array.isArray(entries)) throw new Error('Unexpected log response');
  authService = {
    available: true,
    errorOrWarningCount: entries.length,
    capped: entries.length === 1000,
  };
  rows.push({ code: 'auth_service', count: entries.length, pending: 0 });
} catch {
  authService = { available: false };
  rows.push({ code: 'error', count: 1, pending: 0 });
}
const report = { ...summarizeHealth(rows), sources: { syncTelemetry: true, authService } };
if (process.argv.includes('--send')) {
  const delivery = await deliverHealthOnce(
    report,
    process.env,
    process.env.SIDEKICK_ALERT_STATE_FILE ?? 'tmp/monitor/staging-health.json',
  );
  console.log(JSON.stringify({ delivery }));
}
console.log(JSON.stringify(report, null, 2));
