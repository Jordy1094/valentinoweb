/* Valentino · Panel: recibe los avisos (notificaciones) aunque el panel esté cerrado */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = {b: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.t || 'Valentino', {
    body: d.b || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: d.tag || undefined, renotify: !!d.tag, lang: 'es', data: {u: d.u || './'}
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.u) || './', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    const c = cs.find(x => x.url.includes('/panel/'));
    if (c) { c.postMessage({tipo: 'abrir', u}); return c.focus(); }
    return self.clients.openWindow(u);
  }));
});
