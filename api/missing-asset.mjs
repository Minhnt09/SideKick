// Vercel serves files on disk first. A retired chunk must never cache the SPA shell.
export default function missingAsset(_request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('CDN-Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.status(404).end('Asset not found');
}
