// App del puesto. Sus archivos y los que comparte con ../don-nano quedan guardados para abrir sin señal.
const V = 'dn-puesto-8', C = '../don-nano/';
const APP = ['./', 'puesto.css', 'manifest.webmanifest', 'icons/icon-192.png',
  ...['app.css', 'semilla.json', 'img/marca.webp', 'fonts/bowlby.woff2', 'fonts/hanken.woff2', 'vendor/nostr.js', 'vendor/lame.js', 'vendor/qr.js',
    ...['puesto', 'panel', 'piezas', 'instalar', 'config', 'iconos', 'util', 'datos', 'semana', 'audios', 'secciones', 'voces-ejemplo', 'avisos', 'version', 'voz', 'video', 'voz-trabajador'].map(f => `js/${f}.js`)].map(f => C + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dn-puesto-') && k !== V) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mio = p => u.pathname.startsWith(new URL(p, location).pathname);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !(mio('./') || mio(C)) || e.request.headers.has('range') || u.searchParams.has('revisa')) return;
  const llave = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(V);
    try { const r = await fetch(e.request.url, { cache: 'no-cache' }); if (r.status === 200) c.put(llave, r.clone()); return r; }
    catch (err) { const g = await c.match(llave); if (g) return g; throw err; }
  })());
});
