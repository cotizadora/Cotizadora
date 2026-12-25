const V = 'dn-app-8';
const APP = ['./', 'app.css', 'semilla.json', 'manifest.webmanifest', 'js/app.js', 'js/config.js', 'js/iconos.js', 'js/voces-ejemplo.js', 'js/audios.js', 'js/secciones.js', 'js/piezas.js', 'js/instalar.js', 'js/util.js', 'js/datos.js', 'js/semana.js', 'js/avisos.js', 'js/version.js', 'vendor/nostr.js', 'fonts/bowlby.woff2', 'fonts/hanken.woff2', 'icons/icon-192.png', 'audio/cancion.mp3', 'img/marca.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dn-app-') && k !== V) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  if (e.request.headers.has('range') || u.searchParams.has('revisa')) return; // audio: que lo maneje el navegador
  // Primero la red (para ver siempre lo último) y, si no hay señal, lo guardado.
  const llave = e.request.mode === 'navigate' ? './' : e.request;
  const fijo = /\/(img|fonts|icons|vendor)\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(V), g = await c.match(llave);
    if (fijo && g) return g;
    try {
      const r = await (fijo ? fetch(e.request) : fetch(e.request.url, { cache: 'no-cache' }));
      if (r.ok && r.status === 200) c.put(llave, r.clone());
      return r;
    } catch (err) { if (g) return g; throw err; }
  })());
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* aviso vacío */ }
  const base = new URL('./', location).href;
  e.waitUntil((async () => {
    await self.registration.showNotification(d.titulo || 'Novedad de Don Nano', {
      body: d.texto || 'Toca para ver qué llegó.',
      icon: base + 'icons/icon-192.png', badge: base + 'icons/badge.png',
      image: d.foto ? base + d.foto : undefined,
      tag: d.id || 'novedad', renotify: !(await self.registration.getNotifications({ tag: d.id || 'novedad' })).length, silent: false, vibrate: [120, 60, 120, 60, 240], lang: 'es-CL',
      data: { id: d.id || '' }, actions: d.id ? [{ action: 'oir', title: d.audio === false ? 'Ver' : '▶ Escuchar' }] : [],
    });
    for (const c of await clients.matchAll({ type: 'window' })) c.postMessage({ tipo: 'llego', id: d.id });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const n = e.notification.data?.id || '', url = new URL('./' + (n ? `?novedad=${encodeURIComponent(n)}` : ''), location).href;
  e.waitUntil((async () => {
    for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true }))
      if (c.url.startsWith(new URL('./', location).href)) { await c.focus(); c.postMessage({ tipo: 'abrir', id: n }); return; }
    await clients.openWindow(url);
  })());
});
