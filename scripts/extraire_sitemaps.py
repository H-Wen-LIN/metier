r"""Offres marketing des sites d'emploi étrangers, lues dans les sitemaps qu'ils publient eux-mêmes.

Usage :
    python scripts/extraire_sitemaps.py

Aucune page d'offre n'est ouverte : seuls les sitemaps désignés par robots.txt sont lus. L'intitulé
est tiré de l'adresse de l'offre ; on postule sur le site d'origine (lien gardé).
Écrit data/sitemaps/offres.csv (remplacé à chaque passage) : les colonnes de data/sources/*.csv.
"""
import csv
import gzip
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import unquote

import requests

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "data" / "sitemaps" / "offres.csv"
UA = {"User-Agent": "Mozilla/5.0 (compatible; veille-perso)"}
MAX_SITEMAPS = 80          # par site : on lit lentement, une seconde entre deux fichiers
FRAICHEUR = 30             # jours : une offre dont le sitemap donne une date plus ancienne est écartée
MAX_PAR_SITE = 2000

# nom de la source -> (domaine, adresse d'une offre avec l'intitulé en groupe 1)
SITES = {
    "TanitJobs (Tunisie)": ("www.tanitjobs.com", r"tanitjobs\.com/job/\d+/([^/]+)/?$"),
    "eJobs (Roumanie)": ("www.ejobs.ro", r"ejobs\.ro/user/locuri-de-munca/([^/]+)/\d+/?$"),
    "Naukri (Inde)": ("www.naukri.com", r"naukri\.com/job-listings-(.+?)-\d{6,}/?$"),
    "Catho (Brésil)": ("www.catho.com.br", r"catho\.com\.br/vagas/([^/]+)/\d+/?$"),
    "Bumeran (Argentine)": ("www.bumeran.com.ar", r"bumeran\.com\.ar/empleos/(.+)-\d+\.html$"),
    "Expresso Emprego (Portugal)": ("expressoemprego.pt", r"expressoemprego\.pt/emprego/([^/]+)/\d+/?$"),
    "ZonaJobs (Argentine)": ("www.zonajobs.com.ar", r"zonajobs\.com\.ar/empleos/(.+)-\d+\.html$"),
    "Laborum (Chili)": ("www.laborum.cl", r"laborum\.cl/empleos/(.+)-\d+\.html$"),
    "Bumeran (Pérou)": ("www.bumeran.com.pe", r"bumeran\.com\.pe/empleos/(.+)-\d+\.html$"),
    "VDAB (Belgique)": ("www.vdab.be", r"vdab\.be/vindeenjob/vacatures/\d+/([^/?]+)$",
                        ["https://www.vdab.be/sitemap/vindeenjob/vacatures/index.xml"]),
    "ICTjob (Belgique)": ("www.ictjob.be", r"ictjob\.be/fr/emploi/([^/]+)/[\d-]+$",
                          ["https://www.ictjob.be/fr/jobs-sitemap.xml"]),
    "CV.lv (Lettonie)": ("www.cv.lv", r"cv\.lv/lv/vacancy/\d+/[^/]+/([^/?]+)$", ["https://www.cv.lv/jobs-sitemap.xml"]),
    "CV Keskus (Estonie)": ("www.cvkeskus.ee", r"cvkeskus\.ee/([a-z0-9-]+)-\d{6,}$",
                            ["https://www.cvkeskus.ee/sitemaps/sitemap_ee_jobads_current.xml"]),
}
# Faux amis : le mot « marketing » est dans le nom de l'entreprise, pas dans le poste.
EXCLURE = re.compile(r"call-center|telemarketing|marketing-services|geobpo|logistiek|magazijn|chauffeur|chofer|vendedor|promotor-a?-de-ventas|"
                     r"guardia|ejecutivo-a?-de-ventas|asesor-a?-de-ventas|agente-de-venta|operario|preventie|developer|ingenier|"
                     r"tehnoloog|teenindaja|keukenmedewerker|leerkracht|distributeur|software-engineer|full-stack|conductor|repartidor|cajero|almacen|mozo|limpieza|seguridad", re.I)
SOUS_SITEMAP = re.compile(r"job|offre|emploi|vacanc|oferta|vaga|empleo|locuri|listing|aviso", re.I)

# Intitulé (minuscules, tirets) -> code ROME du site ; le premier motif qui correspond gagne.
ROME = [
    (r"\bseo\b|\bsem\b|referencement", "E1405"),
    (r"community-manager|social-media|redes-sociais|redes-sociales|sociale-media", "E1124"),
    (r"e-?commerce|marketplace", "E1113"),
    (r"\bcrm\b", "D1415"),
    (r"influenc", "M1719"),
    (r"\bcontent\b|content-(creator|manager|marketeer|writer)|\bcontenido|\bconteudo|redactor|copywriter|contentmaker", "E1406"),
    (r"\bevent(s|o|os|en|ment|management|-manager|-coordinator)?\b|\bevenement|\beventos?\b|evenementen|event(verantwoordelijke|planner|co[oö]rdinator|manager)", "E1107"),
    (r"publicit|publicid|advertising|\breclame\b", "E1404"),
    (r"merchandis", "D1506"),
    (r"trade-marketing", "M1706"),
    (r"\bbrand(ing)?\b|brand-manager|de-marca\b|chef-de-produit|product-marketing", "M1703"),
    (r"marketing-digital|digital-marketing|marketing-digitale|online-market|canales-digitales|medios-digitales|"
     r"performance-marketing|\bgrowth\b", "M1718"),
    (r"\bcomunicaci|\bcomunicaç|\bcommunication|\bcommunicatie|\bkommunikation|\bkomunik|\bpresse\b|"
     r"relations-publiques|public-relations|relaciones-publicas", "E1112"),
    (r"(?<!tele)marketing|mercadeo|marketeur|marketeer|turundus", "M1705"),
]
ROME = [(re.compile(m), c) for m, c in ROME]


def lire(url):
    r = requests.get(url, headers=UA, timeout=30)
    r.raise_for_status()
    c = r.content
    return gzip.decompress(c) if c[:2] == b"\x1f\x8b" else c


def entrees(xml):
    """-> [(loc, lastmod ou '')] d'un sitemap ou d'un index de sitemaps."""
    try:
        racine = ET.fromstring(xml)
    except ET.ParseError:
        return []
    out = []
    for e in racine:
        loc = next((x.text.strip() for x in e if x.tag.endswith("loc") and x.text), None)
        mod = next((x.text.strip() for x in e if x.tag.endswith("lastmod") and x.text), "")
        if loc:
            out.append((loc, mod[:10]))
    return out


def rome(titre):
    return next((c for rx, c in ROME if rx.search(titre)), None)


def collecter(nom, domaine, motif, depart=None):
    motif = re.compile(motif)
    robots = lire(f"https://{domaine}/robots.txt").decode("utf-8", "replace")
    file = list(depart) if depart else re.findall(r"(?im)^sitemap:\s*(\S+)", robots)
    limite = f"{date.today() - timedelta(days=FRAICHEUR)}"
    offres, lus = {}, 0
    while file and lus < MAX_SITEMAPS:
        url = file.pop(0)
        lus += 1
        try:
            liste = entrees(lire(url))
        except requests.RequestException as e:
            print(f"  {url} : {e}")
            continue
        time.sleep(1)
        # Index de sitemaps : les plus récents d'abord (VDAB publie un fichier par jour).
        liste.sort(key=lambda e: e[1], reverse=True)
        for loc, mod in liste:
            if re.search(r"\.xml(\.gz)?($|\?)", loc):
                if SOUS_SITEMAP.search(loc):
                    file.append(loc)
                continue
            m = motif.search(loc)
            if mod and mod < "2022":   # date manifestement fausse (Expresso Emprego date tout de 2019) : inconnue
                mod = ""
            if not m or (mod and mod < limite):
                continue
            slug = unquote(m.group(1)).lower()
            code = None if EXCLURE.search(slug) else rome(slug)
            if code:
                offres[loc] = (slug, code, mod)
    print(f"{nom} : {lus} sitemaps lus, {len(offres)} offres marketing")
    # Les plus récentes d'abord, quand le sitemap donne une date.
    garder = sorted(offres.items(), key=lambda kv: kv[1][2], reverse=True)[:MAX_PAR_SITE]
    return [{"source": nom, "id": re.sub(r"\W+", "", loc)[-40:], "rome": code,
             "titre": slug.replace("-", " ").strip().capitalize(), "entreprise": "", "ville": nom.split("(")[-1].rstrip(")"),
             "departement": "", "contrat": "", "date": mod or f"{date.today()}", "salaire": "", "url": loc}
            for loc, (slug, code, mod) in garder]


def main():
    lignes = []
    for nom, (domaine, motif, *depart) in SITES.items():
        try:
            lignes += collecter(nom, domaine, motif, depart[0] if depart else None)
        except Exception as e:          # un site en panne n'empêche pas les autres
            print(f"{nom} : échec ({e})")
    if not lignes:
        sys.exit("Aucune offre : fichier précédent gardé.")
    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    with SORTIE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(lignes[0]), delimiter=";")
        w.writeheader()
        w.writerows(lignes)
    print(f"Écrit : {SORTIE.relative_to(RACINE)} — {len(lignes)} offres")


if __name__ == "__main__":
    main()
