import { readFileSync } from 'node:fs';
/** Use an explicitly granted Preview session only for that exact host; never send it to Supabase. */
export function previewRequest(app, cookieFile, request = fetch) {
  const origin = new URL(app).origin;
  const cookies = cookieFile ? JSON.parse(readFileSync(cookieFile, 'utf8')) : [];
  if (
    !Array.isArray(cookies) ||
    cookies.some(
      (c) => c.domain !== new URL(app).hostname || !c.secure || /[\r\n]/.test(c.name + c.value),
    )
  )
    throw new Error('Preview session belongs to a different host or is invalid');
  return (url, options = {}) => {
    const headers = new Headers(options.headers);
    if (new URL(url).origin === origin && cookies.length)
      headers.set('Cookie', cookies.map((c) => c.name + '=' + c.value).join('; '));
    else headers.delete('Cookie');
    return request(url, { ...options, headers });
  };
}
