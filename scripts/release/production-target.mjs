import assert from 'node:assert/strict';
export function productionTarget(env) {
  const ref = env.SIDEKICK_PRODUCTION_PROJECT_REF;
  assert.match(ref ?? '', /^[a-z0-9]{20}$/, 'Production project ref required');
  // Promoting staging requires a separate, explicit decision and a new release baseline.
  assert.notEqual(ref, 'fcnosvzmzwtqlufpbelr', 'Staging cannot be silently used as Production');
  const key = env.SIDEKICK_PRODUCTION_PUBLISHABLE_KEY;
  assert.ok(key?.startsWith('sb_publishable_'), 'Production publishable key required');
  const app = env.SIDEKICK_PRODUCTION_APP_URL ?? 'https://sidekick-vn.vercel.app';
  assert.equal(app, 'https://sidekick-vn.vercel.app', 'Keep the approved existing primary URL');
  const registration = env.SIDEKICK_REGISTRATION ?? 'public';
  assert.ok(['private', 'public'].includes(registration), 'Invalid release registration mode');
  return { ref, key, app, api: `https://${ref}.supabase.co`, registration };
}
