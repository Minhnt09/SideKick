import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertStagingRole } from '../../scripts/staging/role-guard.mjs';
test('fixture workflows stop after the same backend is promoted to Production', () => {
  const ref = 'fcnosvzmzwtqlufpbelr';
  assert.doesNotThrow(() => assertStagingRole(ref, { projects: { [ref]: 'staging' } }));
  assert.throws(
    () => assertStagingRole(ref, { projects: { [ref]: 'production' } }),
    /workflow blocked/,
  );
  assert.throws(() => assertStagingRole(ref, { projects: {} }), /workflow blocked/);
  assert.throws(() => assertStagingRole(ref, {}), /workflow blocked/);
});
