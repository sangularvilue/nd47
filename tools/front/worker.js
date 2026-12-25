// A small Cloudflare Worker that shows the live game under another address and keeps that address's older app working.
// Nothing is copied: each file is fetched from the published site when somebody asks for it, so every release shows up by itself within minutes.
// It runs as a route in front of the address; paths in OLD go on to whatever was there before (fetch(request) from a route reaches the Worker behind it).
import { reports } from './reports.js';
export const OLD = /^\/(api|hero|renders|cloud|v)(\/|$)/;
export async function handle(request, env, get = fetch) {
  const url = new URL(request.url);
  if (OLD.test(url.pathname)) return get(request);
  if (url.pathname.startsWith('/reports/')) return reports(request, env, url).catch((e) => { console.error(e); return new Response('{"error":"the list cannot be reached right now"}', { status: 500, headers: { 'content-type': 'application/json' } }); });
  if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const head = new Headers(); for (const k of ['accept', 'if-none-match', 'if-modified-since', 'range']) { const v = request.headers.get(k); if (v) head.set(k, v); } // cookies and keys of this address stay here
  const res = await get(env.SITE.replace(/\/$/, '') + url.pathname + url.search, { method: request.method, headers: head, redirect: 'follow', cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 60, '300-599': 0 } } }); // kept near the player for a minute only
  const out = new Headers(res.headers); out.delete('set-cookie'); out.set('x-robots-tag', 'noindex');
  // An account may tell browsers to keep files for hours: after a release old and new files would run together. Asked again every time, an unchanged file costs a few bytes (304).
  if (/\.(png|jpe?g|webp|glb|bin|ktx2|mp3|ogg)$/.test(url.pathname)) out.set('cache-control', 'public, max-age=600'); else out.set('cache-control', 'no-cache');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}
export default { fetch: (request, env) => handle(request, env) };
