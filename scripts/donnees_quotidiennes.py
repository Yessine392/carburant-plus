#!/usr/bin/env python3
"""Tâche quotidienne (GitHub Actions) : prépare les données qui ne sont pas
disponibles en direct, sans base de données.

Produit trois fichiers versionnés dans le dépôt :
- donnees/tendance.json : prix moyens des 30 derniers jours, en France et
  par département (source : fichiers quotidiens de donnees.roulez-eco.fr) ;
- donnees/europe.json : prix moyens hebdomadaires en France et dans les pays
  frontaliers (source : Weekly Oil Bulletin de la Commission européenne, CC BY 4.0) ;
- donnees/enseignes.json : enseigne de chaque station, d'après le jeu « Stations service »
  d'OpenStreetMap France (contributeurs OpenStreetMap, ODbL) ;
- public/historique/<département>.json : prix de chaque station sur 30 jours, servis
  tels quels au navigateur pour la courbe de la fiche station (mêmes fichiers quotidiens
  que la tendance).

Chaque partie est indépendante : si une source ne répond pas, le fichier précédent
est conservé et les autres parties sont quand même mises à jour.
"""
from __future__ import annotations

import functools
import io
import json
import sys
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

@functools.lru_cache(maxsize=None)
def zip_du_jour(jour: date) -> bytes:
    """Fichier quotidien (zip, ~1 Mo), téléchargé une seule fois par exécution."""
    return telecharger(f"https://donnees.roulez-eco.fr/opendata/jour/{jour:%Y%m%d}")


def xml_du_jour(jour: date) -> bytes:
    with zipfile.ZipFile(io.BytesIO(zip_du_jour(jour))) as z:
        return z.read(z.namelist()[0])


def moyennes_du_jour(jour: date) -> dict:
    """Moyennes par carburant (France et départements) d'après le fichier du jour."""
    xml = xml_du_jour(jour)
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


def maj_historique() -> None:
    """Prix de chaque station jour par jour, un fichier par département.

    Format compact : pour chaque station et chaque carburant, seuls les changements
    sont gardés, sous la forme [indice du jour, prix]. Le navigateur reconstitue la
    série complète en prolongeant le dernier prix connu.
    """
    hier = date.today() - timedelta(days=1)
    jours = [hier - timedelta(days=i) for i in range(JOURS - 1, -1, -1)]
    series: dict[str, dict[str, dict[str, list]]] = {}  # dép -> station -> carburant -> [[i, prix]]
    lus = 0
    for i, j in enumerate(jours):
        try:
            xml = xml_du_jour(j)
        except Exception as e:
            print(f"historique : {j} indisponible ({e})", file=sys.stderr)
            continue
        lus += 1
        for _, pdv in ET.iterparse(io.BytesIO(xml)):
            if pdv.tag != "pdv":
                continue
            dep, ident = departement(pdv.get("cp", "")), pdv.get("id", "")
            if dep and ident.isdigit():
                station = series.setdefault(dep, {}).setdefault(ident, {})
                for prix in pdv.findall("prix"):
                    code = NOMS_XML.get(prix.get("nom", ""))
                    try:
                        valeur = float(prix.get("valeur", ""))
                    except ValueError:
                        continue
                    if valeur > 100:
                        valeur /= 1000
                    if not code or not 0.3 < valeur < 4:
                        continue
                    valeur = round(valeur, 3)
                    s = station.setdefault(code, [])
                    if not s or s[-1][1] != valeur:
                        s.append([i, valeur])
            pdv.clear()
    if lus < 7:
        raise RuntimeError(f"seulement {lus} jours lus, fichiers conservés")
    cles = [j.isoformat() for j in jours]
    for dep, stations in series.items():
        stations = {k: v for k, v in sorted(stations.items()) if v}
        ecrire_json(RACINE / f"public/historique/{dep}.json", {"jours": cles, "stations": stations})
    print(f"historique : {lus} jours, {sum(len(v) for v in series.values())} stations, {len(series)} départements")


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

# Jeu « Stations service » publié par OpenStreetMap France sur data.gouv.fr : rapprochement
# quotidien (projet Osmose-QA) entre les stations officielles et OpenStreetMap, avec la
# référence officielle dans le tag ref:FR:prix-carburants. Bien plus fiable qu'Overpass.
JEU_OSM = "https://www.data.gouv.fr/api/1/datasets/66feedb2bc371e9948215b5a/"
GENERIQUES = {"station", "station service", "station-service", "carburant", "carburants", "fuel"}
# Harmonisation de quelques graphies fréquentes dans OpenStreetMap.
ALIAS = {
    "total": "TotalEnergies",
    "total access": "TotalEnergies Access",
    "intermarche": "Intermarché",
    "e.leclerc": "E.Leclerc",
    "leclerc": "E.Leclerc",
    "e. leclerc": "E.Leclerc",
    "u": "Système U",
    "total contact": "TotalEnergies Contact",
    "systeme u": "Système U",
}


def nom_enseigne(tags: dict) -> str | None:
    for cle in ("brand", "name", "operator"):
        v = (tags.get(cle) or "").strip()
        if v and v.lower() not in GENERIQUES and len(v) <= 40:
            return ALIAS.get(v.lower(), v)
    return None


def maj_enseignes() -> None:
    import csv

    meta = json.loads(telecharger(JEU_OSM))
    ressource = next(r for r in meta["resources"] if r.get("format", "").lower() == "csv" or r["url"].endswith(".csv"))
    brut = telecharger(ressource["url"])
    print(f"enseignes : {ressource['url']} ({len(brut)} octets) {brut[:40]!r}")
    if brut[:3] == b"BZh":  # fichier compressé (bzip2, cas actuel)
        import bz2

        brut = bz2.decompress(brut)
    elif brut[:2] == b"\x1f\x8b":  # ou gzip
        import gzip

        brut = gzip.decompress(brut)
    try:
        texte = brut.decode("utf-8-sig")
    except UnicodeDecodeError:
        texte = brut.decode("latin-1")
    lecteur = csv.DictReader(io.StringIO(texte))
    print(f"enseignes : colonnes {lecteur.fieldnames[:40]}")
    col_ref = next(c for c in lecteur.fieldnames if "prix-carburants" in c or c in ("ref", "id"))
    resultat = {}
    for ligne in lecteur:
        ref = (ligne.get(col_ref) or "").strip()
        nom = nom_enseigne(ligne)
        if ref.isdigit() and nom:
            resultat[ref] = nom
    if len(resultat) < 1000:
        raise RuntimeError(f"seulement {len(resultat)} enseignes trouvées")
    ecrire_json(RACINE / "donnees/enseignes.json", dict(sorted(resultat.items())))
    print(f"enseignes : {len(resultat)} stations")


if __name__ == "__main__":
    erreurs = 0
    parties = sys.argv[1:] or ["tendance", "historique", "europe", "enseignes"]
    taches = (
        ("tendance", maj_tendance),
        ("historique", maj_historique),
        ("europe", maj_europe),
        ("enseignes", maj_enseignes),
    )
    for nom, fn in taches:
        if nom not in parties:
            continue
        try:
            fn()
        except Exception as e:
            erreurs += 1
            print(f"{nom} : échec ({e})", file=sys.stderr)
    sys.exit(1 if erreurs == len(parties) else 0)
