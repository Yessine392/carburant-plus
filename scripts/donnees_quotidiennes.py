#!/usr/bin/env python3
"""Tâche quotidienne (GitHub Actions) : prépare les données qui ne sont pas
disponibles en direct, sans base de données.

Produit trois fichiers versionnés dans le dépôt :
- donnees/tendance.json : prix moyens des 30 derniers jours, en France et
  par département (source : fichiers quotidiens de donnees.roulez-eco.fr) ;
- donnees/europe.json : prix moyens hebdomadaires en France et dans les pays
  frontaliers (source : Weekly Oil Bulletin de la Commission européenne, CC BY 4.0) ;
- donnees/enseignes.json : enseigne de chaque station, retrouvée dans OpenStreetMap
  (contributeurs OpenStreetMap, ODbL).

Chaque partie est indépendante : si une source ne répond pas, le fichier précédent
est conservé et les autres parties sont quand même mises à jour.
"""
from __future__ import annotations

import io
import json
import math
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import date, datetime, timedelta
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "CarburantPlus/1.0 (application libre Code Commun)"}
JOURS = 30

# Codes internes de l'application ← noms du fichier quotidien.
NOMS_XML = {"Gazole": "gazole", "SP95": "sp95", "E10": "e10", "SP98": "sp98", "E85": "e85", "GPLc": "gplc"}


def telecharger(url: str, donnees: bytes | None = None, delai: int = 120) -> bytes:
    req = urllib.request.Request(url, data=donnees, headers=UA)
    with urllib.request.urlopen(req, timeout=delai) as rep:
        return rep.read()


def ecrire_json(chemin: Path, contenu) -> None:
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(contenu, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def lire_json(chemin: Path, defaut):
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except Exception:
        return defaut


def departement(cp: str) -> str | None:
    """Code département à partir du code postal (Corse regroupée en « 20 »)."""
    if not cp or len(cp) != 5 or not cp.isdigit():
        return None
    return cp[:3] if cp.startswith("97") else cp[:2]


# ---------------------------------------------------------------------------
# 1. Tendance sur 30 jours
# ---------------------------------------------------------------------------

def moyennes_du_jour(jour: date) -> dict:
    """Moyennes par carburant (France et départements) d'après le fichier du jour."""
    brut = telecharger(f"https://donnees.roulez-eco.fr/opendata/jour/{jour:%Y%m%d}")
    with zipfile.ZipFile(io.BytesIO(brut)) as z:
        xml = z.read(z.namelist()[0])
    limite = datetime.combine(jour - timedelta(days=7), datetime.min.time())
    sommes: dict[str, dict[str, list[float]]] = {}  # zone -> carburant -> [somme, nombre]
    for _, pdv in ET.iterparse(io.BytesIO(xml)):
        if pdv.tag != "pdv":
            continue
        dep = departement(pdv.get("cp", ""))
        for prix in pdv.findall("prix"):
            code = NOMS_XML.get(prix.get("nom", ""))
            try:
                valeur = float(prix.get("valeur", ""))
                maj = datetime.fromisoformat(prix.get("maj", "").replace(" ", "T")[:19])
            except ValueError:
                continue
            if valeur > 100:  # anciens fichiers : millièmes d'euro
                valeur /= 1000
            # On ignore les prix aberrants et ceux qui n'ont pas bougé depuis plus d'une semaine.
            if not code or not 0.3 < valeur < 4 or maj < limite:
                continue
            for zone in ("FR", dep):
                if zone:
                    s = sommes.setdefault(zone, {}).setdefault(code, [0.0, 0])
                    s[0] += valeur
                    s[1] += 1
        pdv.clear()
    return {
        zone: {c: round(s / n, 3) for c, (s, n) in par_carburant.items() if n >= 3}
        for zone, par_carburant in sommes.items()
    }


def maj_tendance() -> None:
    chemin = RACINE / "donnees/tendance.json"
    ancien = lire_json(chemin, {})
    par_jour: dict[str, dict] = ancien.get("brut", {})
    hier = date.today() - timedelta(days=1)
    jours = [hier - timedelta(days=i) for i in range(JOURS - 1, -1, -1)]
    for j in jours:
        cle = j.isoformat()
        if cle in par_jour:
            continue
        try:
            par_jour[cle] = moyennes_du_jour(j)
            print(f"tendance : {cle} ok")
        except Exception as e:  # jour manquant : on continue
            print(f"tendance : {cle} indisponible ({e})", file=sys.stderr)
    gardes = [j.isoformat() for j in jours if j.isoformat() in par_jour]
    if not gardes:
        print("tendance : aucune donnée, fichier conservé", file=sys.stderr)
        return
    brut = {j: par_jour[j] for j in gardes}
    ecrire_json(chemin, {"majLe": datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"), "jours": gardes, "brut": brut})


# ---------------------------------------------------------------------------
# 2. Prix dans les pays frontaliers (Weekly Oil Bulletin)
# ---------------------------------------------------------------------------

URL_BULLETIN = (
    "https://energy.ec.europa.eu/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en"
    "?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx"
)
PAYS = {"FR": "France", "BE": "Belgique", "LU": "Luxembourg", "DE": "Allemagne", "ES": "Espagne", "IT": "Italie"}
COLONNES = {"euro95": "sp95", "diesel": "gazole", "LPG": "gplc"}


def maj_europe() -> None:
    import openpyxl  # installé par la tâche GitHub Actions

    classeur = openpyxl.load_workbook(io.BytesIO(telecharger(URL_BULLETIN)), read_only=True)
    feuille = classeur["Prices with taxes"]
    lignes = feuille.iter_rows(values_only=True)
    entetes = [str(c or "") for c in next(lignes)]
    index = {}
    for i, nom in enumerate(entetes):
        pays, _, reste = nom.partition("_price_with_tax_")
        if pays in PAYS and reste in COLONNES:
            index[(pays, COLONNES[reste])] = i
    semaines = []
    for ligne in lignes:
        if isinstance(ligne[0], datetime):
            semaines.append(ligne)
        if len(semaines) >= 5:
            break
    if not semaines:
        raise RuntimeError("bulletin vide")

    def prix(ligne, pays, code):
        v = ligne[index[(pays, code)]] if (pays, code) in index else None
        # Les prix sont en euros pour 1 000 litres ; on ignore les cases vides.
        return round(v / 1000, 3) if isinstance(v, (int, float)) and v > 300 else None

    recente = semaines[0]
    resultat = {
        "semaine": recente[0].date().isoformat(),
        "source": "Commission européenne, Weekly Oil Bulletin (CC BY 4.0)",
        "pays": {
            p: {"nom": nom, **{c: prix(recente, p, c) for c in COLONNES.values()}} for p, nom in PAYS.items()
        },
        # Évolution nationale sur les 5 dernières semaines (France), du plus ancien au plus récent.
        "historiqueFrance": [
            {"semaine": l[0].date().isoformat(), **{c: prix(l, "FR", c) for c in COLONNES.values()}}
            for l in reversed(semaines)
        ],
    }
    ecrire_json(RACINE / "donnees/europe.json", resultat)
    print(f"europe : semaine du {resultat['semaine']}")


# ---------------------------------------------------------------------------
# 3. Enseignes (OpenStreetMap)
# ---------------------------------------------------------------------------

URL_STATIONS = (
    "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/"
    "prix-des-carburants-en-france-flux-instantane-v2/exports/json?select=id,geom"
)
# La requête France entière dépasse souvent le délai des serveurs Overpass : on découpe
# la métropole et la Corse en carreaux de 3°, et on essaie plusieurs serveurs publics.
SERVEURS_OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
CARREAUX = [(la, lo) for la in (41.0, 44.0, 47.0, 50.0) for lo in (-5.5, -2.5, 0.5, 3.5, 6.5)]


def elements_osm() -> list:
    import time

    elements = []
    for la, lo in CARREAUX:
        requete = f'[out:json][timeout:90];nwr["amenity"="fuel"]({la},{lo},{la + 3},{lo + 3.1});out center tags;'
        for essai in range(len(SERVEURS_OVERPASS) * 2):
            serveur = SERVEURS_OVERPASS[essai % len(SERVEURS_OVERPASS)]
            try:
                rep = telecharger(serveur, urllib.parse.urlencode({"data": requete}).encode(), delai=120)
                elements += json.loads(rep).get("elements", [])
                break
            except Exception as e:
                print(f"enseignes : carreau {la},{lo} sur {serveur} : {e}", file=sys.stderr)
                time.sleep(5)
        else:
            raise RuntimeError(f"carreau {la},{lo} indisponible")
        time.sleep(1)
    return elements

GENERIQUES = {"station", "station service", "station-service", "carburant", "total", "fuel"}
# Harmonisation de quelques graphies fréquentes dans OpenStreetMap.
ALIAS = {
    "total": "TotalEnergies",
    "total access": "TotalEnergies Access",
    "intermarché": "Intermarché",
    "e.leclerc": "E.Leclerc",
    "leclerc": "E.Leclerc",
    "carrefour market": "Carrefour Market",
    "super u": "Super U",
    "hyper u": "Hyper U",
    "système u": "Système U",
}


def distance_m(a_lat, a_lon, b_lat, b_lon) -> float:
    x = math.radians(b_lon - a_lon) * math.cos(math.radians((a_lat + b_lat) / 2))
    y = math.radians(b_lat - a_lat)
    return math.hypot(x, y) * 6_371_000


def nom_enseigne(tags: dict) -> str | None:
    for cle in ("brand", "name", "operator"):
        v = (tags.get(cle) or "").strip()
        if v and v.lower() not in GENERIQUES and len(v) <= 40:
            return ALIAS.get(v.lower(), v)
    return None


def maj_enseignes() -> None:
    stations = json.loads(telecharger(URL_STATIONS))
    grille: dict[tuple[int, int], list] = {}
    for el in elements_osm():
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lon = el.get("lon") or (el.get("center") or {}).get("lon")
        nom = nom_enseigne(el.get("tags", {}))
        if lat is None or lon is None or not nom:
            continue
        grille.setdefault((int(lat * 100), int(lon * 100)), []).append((lat, lon, nom))
    resultat = {}
    for s in stations:
        g = s.get("geom") or {}
        lat, lon = g.get("lat"), g.get("lon")
        if lat is None or lon is None:
            continue
        meilleur = None
        ci, cj = int(lat * 100), int(lon * 100)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for o_lat, o_lon, nom in grille.get((ci + di, cj + dj), []):
                    d = distance_m(lat, lon, o_lat, o_lon)
                    if d <= 150 and (meilleur is None or d < meilleur[0]):
                        meilleur = (d, nom)
        if meilleur:
            resultat[str(s["id"])] = meilleur[1]
    if len(resultat) < 1000:
        raise RuntimeError(f"seulement {len(resultat)} enseignes trouvées")
    ecrire_json(RACINE / "donnees/enseignes.json", dict(sorted(resultat.items())))
    print(f"enseignes : {len(resultat)} / {len(stations)} stations")


if __name__ == "__main__":
    erreurs = 0
    parties = sys.argv[1:] or ["tendance", "europe", "enseignes"]
    for nom, fn in (("tendance", maj_tendance), ("europe", maj_europe), ("enseignes", maj_enseignes)):
        if nom not in parties:
            continue
        try:
            fn()
        except Exception as e:
            erreurs += 1
            print(f"{nom} : échec ({e})", file=sys.stderr)
    sys.exit(1 if erreurs == len(parties) else 0)
