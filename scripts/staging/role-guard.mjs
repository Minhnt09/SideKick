import { readFileSync } from 'node:fs';
// A promoted backend must stop accepting destructive staging fixtures immediately.
// Missing/invalid role is an error; names like "staging" do not grant test permission.
export function assertStagingRole(ref, registry) {
  const roles =
    registry ??
    JSON.parse(
      readFileSync(new URL('../../supabase/environment-roles.json', import.meta.url), 'utf8'),
    );
  if (roles?.projects?.[ref] !== 'staging')
    throw new Error(
      'Staging fixture workflow blocked: project is not registered as staging. No remote test writes are authorized.',
    );
}
