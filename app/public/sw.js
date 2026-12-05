// Pod tym adresem działał kiedyś service worker poprzedniej wersji strony.
// Ten plik go zastępuje: czyści cache, wyrejestrowuje się i przeładowuje karty,
// żeby wszyscy zobaczyli symulator zamiast starej strony z cache.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) client.navigate(client.url);
    })(),
  );
});
