import { createRemoteJWKSet, jwtVerify } from 'jose';
import { origin } from '../scripts/cdn-cache.mjs';

const issuer = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'));

export async function authorize(token, sha, jwks = keys) {
  let claims;
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience: origin + '/api/warm-cdn',
      algorithms: ['RS256'],
      maxTokenAge: '5m',
      requiredClaims: ['exp', 'sha'],
    });
    claims = payload;
  } catch {
    return 401;
  }
  if (
    claims.repository_id !== '1477499550' ||
    claims.ref !== 'refs/heads/main' ||
    claims.workflow_ref !== 'Minhnt09/SideKick/.github/workflows/warm-cdn.yml@refs/heads/main' ||
    !['status', 'workflow_dispatch'].includes(claims.event_name)
  )
    return 403;
  if (claims.sha !== sha) return 409;
  return 200;
}
