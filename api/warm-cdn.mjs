import { authorize } from '../scripts/cdn-auth.mjs';
import { warmCdn } from '../scripts/cdn-cache.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST' || process.env.VERCEL_ENV !== 'production')
    return res.status(404).end();
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return res.status(401).end();
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const status = await authorize(token, sha);
  if (status !== 200) return res.status(status).end();
  try {
    const result = await warmCdn();
    return res.status(200).json({ ...result, sha, region: process.env.VERCEL_REGION });
  } catch (error) {
    console.error('CDN warmup failed', error.message);
    return res.status(502).end();
  }
}
