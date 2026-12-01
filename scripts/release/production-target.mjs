import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
export function productionTarget(env, registry) {
  const ref = env.SIDEKICK_PRODUCTION_PROJECT_REF;
  assert.match(ref ?? '', /^[a-z0-9]{20}$/, 'Production project ref required');
  if (ref === 'fcnosvzmzwtqlufpbelr') {
    const roles =
      registry ??
      JSON.parse(
        readFileSync(new URL('../../supabase/environment-roles.json', import.meta.url), 'utf8'),
      );
    assert.equal(
      roles.projects?.[ref],
      'production',
      'Project must be explicitly promoted before Production packaging',
    );
  }
  const key = env.SIDEKICK_PRODUCTION_PUBLISHABLE_KEY;
  assert.ok(key?.startsWith('sb_publishable_'), 'Production publishable key required');
  const app = env.SIDEKICK_PRODUCTION_APP_URL ?? 'https://sidekick-vn.vercel.app';
  assert.equal(app, 'https://sidekick-vn.vercel.app', 'Keep the approved existing primary URL');
  const registration = env.SIDEKICK_REGISTRATION ?? 'public';
  assert.ok(['private', 'public'].includes(registration), 'Invalid release registration mode');
  return { ref, key, app, api: `https://${ref}.supabase.co`, registration };
}
