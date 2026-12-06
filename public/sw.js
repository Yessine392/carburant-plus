// Service worker de Carburant + : fonctionnement hors ligne.
// - pages : réseau d'abord, copie en cache en secours ;
// - fichiers statiques (/_next/static, icônes, worker de carte) : cache d'abord ;
// - API (/api/stations, /api/trajet) : réseau d'abord, dernière réponse en secours ;
// - tuiles de carte : jamais mises en cache ici (respect des conditions d'OpenFreeMap).
const VERSION = "v1";
const CACHE_PAGES = `cp-pages-${VERSION}`;
const CACHE_STATIQUE = `cp-statique-${VERSION}`;
const CACHE_API = `cp-api-${VERSION}`;
const PAGES = ["/", "/trajet", "/a-propos", "/manifest.webmanifest", "/icone.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE_PAGES)
      .then((c) => c.addAll(PAGES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  const gardes = [CACHE_PAGES, CACHE_STATIQUE, CACHE_API];
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => !gardes.includes(c)).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

async function reseauDabord(requete, nomCache) {
  const cache = await caches.open(nomCache);
  try {
    const reponse = await fetch(requete);
    if (reponse.ok) cache.put(requete, reponse.clone());
    return reponse;
  } catch (erreur) {
    const copie = (await cache.match(requete)) || (requete.mode === "navigate" ? await cache.match("/") : undefined);
    if (copie) return copie;
    throw erreur;
  }
}

async function cacheDabord(requete) {
  const cache = await caches.open(CACHE_STATIQUE);
  const copie = await cache.match(requete);
  if (copie) return copie;
  const reponse = await fetch(requete);
  if (reponse.ok) cache.put(requete, reponse.clone());
  return reponse;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") e.respondWith(reseauDabord(req, CACHE_PAGES));
  else if (url.pathname.startsWith("/api/stations") || url.pathname.startsWith("/api/trajet"))
    e.respondWith(reseauDabord(req, CACHE_API));
  else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icones/") || url.pathname.startsWith("/maplibre/"))
    e.respondWith(cacheDabord(req));
});
