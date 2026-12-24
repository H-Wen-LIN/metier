/* Service worker : le site reste utilisable hors connexion et se recharge plus vite.
   - fichiers versionnés (?v=…), polices, bibliothèques du CDN : servis depuis le cache ;
   - pages et données (resume.json) : réseau d'abord, cache si le réseau ne répond pas en 4 s. */
const CACHE = "metier-v1";
const RESEAU_D_ABORD = /\.html$|\/$|\.json$|\.md$/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const local = u.origin === location.origin, cdn = u.hostname === "cdn.jsdelivr.net";
  if (!local && !cdn) return;                                   // tuiles de carte, sites tiers : pas touchés
  if (local && RESEAU_D_ABORD.test(u.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const rep = await Promise.race([fetch(r), new Promise((_, non) => setTimeout(() => non(new Error("lent")), 4000))]);
        if (rep.ok) cache.put(r.url.split("?")[0], rep.clone());
        return rep;
      } catch (err) {
        return (await cache.match(r.url.split("?")[0])) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache => {
    const deja = await cache.match(r);
    if (deja) return deja;
    const rep = await fetch(r);
    if (rep.ok || rep.type === "opaque") cache.put(r, rep.clone());
    return rep;
  }));
});
