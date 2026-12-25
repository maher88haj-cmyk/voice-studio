// Offline support: try the network first (so updates arrive), fall back to the saved copy.
// Also adds the two headers that allow multi-core audio separation on hosts that cannot set headers.
const CACHE = 'voice-studio-v20';
const SHELL = ['./', './index.html', './style.css', './lang.js', './app.js', './visual.js', './studio.js', './compose.js', './boot.js', './dj.js', './djcore.js', './cut.js', './net.js', './karaoke.js', './coach.js', './share.js', './align.js', './listen.js', './tools.js', './stretch.js', './deck-worklet.js', './engine.js', './make.js', './stems.js', './manifest.webmanifest', './photo.jpg', './icon-192.png', './icon-512.png', './icon-mask.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('voice-studio-') && k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
const iso = r => { if (!r || r.type === 'opaque' || r.type === 'opaqueredirect' || r.status === 0) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'credentialless'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mine = u.origin === location.origin;
  if (e.request.method !== 'GET' || !/^https?:$/.test(u.protocol) || !(mine || /(^|\.)(googleapis|gstatic|jsdelivr|cloudflare)\.(com|net)$/.test(u.hostname))) return; // big AI models keep their own cache
  if (!mine) { e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }))); return; }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return iso(r); }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(iso)));
});
