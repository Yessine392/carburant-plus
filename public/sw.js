// Service worker de Carburant + : fonctionnement hors ligne.
// - pages : réseau d'abord, copie en cache en secours ;
// - fichiers statiques (/_next/static, icônes, worker de carte) : cache d'abord ;
// - API (/api/stations, /api/trajet) : réseau d'abord, dernière réponse en secours ;
// - tuiles de carte : jamais mises en cache ici (respect des conditions d'OpenFreeMap) ;
// - alertes de prix : seuils reçus de la page, vérifiés en arrière-plan (synchronisation
//   périodique, si le navigateur l'autorise) et notifiés localement. Aucun serveur de push.
const VERSION = "v2";
const CACHE_PAGES = `cp-pages-${VERSION}`;
const CACHE_STATIQUE = `cp-statique-${VERSION}`;
const CACHE_API = `cp-api-${VERSION}`;
const CACHE_ALERTES = "cp-alertes";
const PAGES = ["/", "/trajet", "/bornes", "/a-propos", "/manifest.webmanifest", "/icone.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE_PAGES)
      .then((c) => c.addAll(PAGES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  const gardes = [CACHE_PAGES, CACHE_STATIQUE, CACHE_API, CACHE_ALERTES];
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
  else if (
    url.pathname.startsWith("/api/stations") ||
    url.pathname.startsWith("/api/trajet") ||
    url.pathname.startsWith("/api/bornes") ||
    url.pathname.startsWith("/api/tendance")
  )
    e.respondWith(reseauDabord(req, CACHE_API));
  else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icones/") || url.pathname.startsWith("/maplibre/"))
    e.respondWith(cacheDabord(req));
});

// ---------------------------------------------------------------------------
// Alertes de prix
// ---------------------------------------------------------------------------

const CLE_ALERTES = "/__alertes";
const NOMS = { gazole: "Gazole", e10: "SP95-E10", sp95: "SP95", sp98: "SP98", e85: "E85", gplc: "GPLc" };
const prixLisible = (v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 3 });

async function lireAlertes() {
  const rep = await (await caches.open(CACHE_ALERTES)).match(CLE_ALERTES);
  return rep ? rep.json() : [];
}

async function ecrireAlertes(alertes) {
  const cache = await caches.open(CACHE_ALERTES);
  await cache.put(CLE_ALERTES, new Response(JSON.stringify(alertes), { headers: { "Content-Type": "application/json" } }));
}

self.addEventListener("message", (e) => {
  if (e.data?.type === "alertes" && Array.isArray(e.data.alertes)) e.waitUntil(ecrireAlertes(e.data.alertes));
});

async function verifierAlertes() {
  const alertes = await lireAlertes();
  if (!alertes.length) return;
  const rep = await fetch(`/api/stations?ids=${alertes.map((a) => encodeURIComponent(a.id)).join(",")}`);
  if (!rep.ok) return;
  const { stations } = await rep.json();
  const majs = [];
  for (const a of alertes) {
    const s = stations.find((x) => x.id === a.id);
    const p = s?.carburants?.[a.carburant];
    const prix = p && !p.rupture ? p.prix : null;
    if (prix === null) {
      majs.push(a);
      continue;
    }
    if (prix <= a.seuil && prix !== a.dernierPrixNotifie) {
      await self.registration.showNotification(`${NOMS[a.carburant] ?? a.carburant} à ${prixLisible(prix)} € · ${a.etiquette}`, {
        body: `${s.enseigne ?? s.adresse}, ${s.ville} : sous votre seuil de ${prixLisible(a.seuil)} €.`,
        icon: "/icones/icone-192.png",
        badge: "/icones/icone-192.png",
        tag: `alerte-${a.id}`,
        data: { url: `/?station=${a.id}` },
      });
      majs.push({ ...a, dernierPrixNotifie: prix });
    } else majs.push(prix > a.seuil ? { ...a, dernierPrixNotifie: null } : a);
  }
  await ecrireAlertes(majs);
}

self.addEventListener("periodicsync", (e) => {
  if (e.tag === "verifier-alertes") e.waitUntil(verifierAlertes().catch(() => {}));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url ?? "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenetres) => {
      const ouverte = fenetres.find((f) => new URL(f.url).origin === self.location.origin);
      if (ouverte) return ouverte.navigate(url).then((f) => f?.focus());
      return self.clients.openWindow(url);
    }),
  );
});
