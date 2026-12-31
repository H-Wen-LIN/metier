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
    "CVonline (Lituanie)": ("www.cvonline.lt", r"cvonline\.lt/lt/vacancy/\d+/[^/]+/([^/?]+)$", ["https://www.cvonline.lt/jobs-sitemap.xml"]),
    "Multitrabajos (Équateur)": ("www.multitrabajos.com", r"multitrabajos\.com/empleos/(.+)-\d+\.html$"),
    "Konzerta (Panama)": ("www.konzerta.com", r"konzerta\.com/empleos/(.+)-\d+\.html$"),
    "Bumeran (Venezuela)": ("www.bumeran.com.ve", r"bumeran\.com\.ve/empleos/(.+)-\d+\.html$"),
    "Bumeran (Mexique)": ("www.bumeran.com.mx", r"bumeran\.com\.mx/empleos/(.+)-\d+\.html$"),
    "Infostud (Serbie)": ("poslovi.infostud.com", r"infostud\.com/posao/([^/]+)/[^/]+/\d+$", ["https://poslovi.infostud.com/sitemap-jobs.xml"]),
    "Profession.hu (Hongrie)": ("www.profession.hu", r"profession\.hu/allas/(.+)-\d+$",
                                ["https://www.profession.hu/sitemap-listings-marketing-hu.xml"], "M1705"),
    "Jobberman (Nigeria)": ("www.jobberman.com", r"jobberman\.com/listings/(.+)-[a-z0-9]{6}$",
                            ["https://www.jobberman.com/sitemap-listings-marketing-communications-en.xml"], "M1705"),
    "Jobberman (Ghana)": ("www.jobberman.com.gh", r"jobberman\.com\.gh/listings/(.+)-[a-z0-9]{6}$",
                          ["https://www.jobberman.com.gh/sitemap-listings-marketing-communications-en.xml"], "M1705"),
    "BrighterMonday (Kenya)": ("www.brightermonday.co.ke", r"brightermonday\.co\.ke/listings/(.+)-[a-z0-9]{6}$",
                               ["https://www.brightermonday.co.ke/sitemap-listings-marketing-communications-en.xml"], "M1705"),
    "BrighterMonday (Ouganda)": ("www.brightermonday.co.ug", r"brightermonday\.co\.ug/listings/(.+)-[a-z0-9]{6}$",
                                 ["https://www.brightermonday.co.ug/sitemap-listings-marketing-communications-en.xml"], "M1705"),
    "Wuzzuf (Égypte)": ("wuzzuf.net", r"wuzzuf\.net/jobs/p/[a-z0-9]+-(.+)-egypt$",
                        [f"https://wuzzuf.net/sitemap-job-{i}.xml" for i in range(1, 6)]),
    "Wuzzuf (Arabie saoudite)": ("wuzzuf.net", r"wuzzuf\.net/saudi/jobs/p/[a-z0-9]+-(.+)-saudi-arabia$",
                                 [f"https://wuzzuf.net/sitemap-saudi-job-{i}.xml" for i in range(1, 4)]),
    "VietnamWorks (Vietnam)": ("www.vietnamworks.com", r"vietnamworks\.com/(.+)-\d{15,}-\d+-jv$", ["https://www.vietnamworks.com/sitemap/jobs.xml"]),
    "Magneto (Colombie)": ("www.magneto365.com", r"magneto365\.com/co/empleos/(.+)-\d+$", ["https://sitemaps.magneto365.com/sitemap-jobs.xml"]),
    "Posao.hr (Croatie)": ("www.posao.hr", r"posao\.hr/oglasi/([^/]+)/\d+/?$", ["https://www.posao.hr/sitemaps-main.xml.gz"]),
    "Zaplata (Bulgarie)": ("www.zaplata.bg", r"zaplata\.bg/[^/]+/[^/]+/\d+/([^/]+)/?$",
                           [f"https://www.zaplata.bg/sitemaps/sitemap-ads-{i}.xml" for i in range(1, 4)]),
    "Maukerja (Malaisie)": ("www.maukerja.my", r"maukerja\.my/job/[A-Za-z0-9]{10}-(.+)$",
                            ["https://www.maukerja.my/mk_job1.xml", "https://www.maukerja.my/mk_job2.xml"]),
    "Trabajando (Chili)": ("www.trabajando.cl", r"trabajando\.cl/trabajo/\d+-(.+)$"),
    "JustJoin.it (Pologne)": ("justjoin.it", r"justjoin\.it/job-offer/(.+)$"),
    "EmploiDakar (Sénégal)": ("www.emploidakar.com", r"emploidakar\.com/offre-demploi/([^/]+)/?$",
                              ["https://www.emploidakar.com/job_listing-sitemap.xml"]),
    "Merojob (Népal)": ("merojob.com", r"merojob\.com/([a-z0-9-]+)-\d+/?$"),
    "Alfred (Islande)": ("alfred.is", r"alfred\.is/starf/(.+)$"),
    "Rozee (Pakistan)": ("www.rozee.pk", r"rozee\.pk/(.+)-jobs-\d+$", ["https://www.rozee.pk/sitemap/jobs.xml"]),
    # Portail public de l'emploi de Singapour (ministère du Travail) ; robots.txt autorise tout.
    "MyCareersFuture (Singapour)": ("www.mycareersfuture.gov.sg", r"mycareersfuture\.gov\.sg/job/[^/]+/(.+)-[0-9a-f]{32}$",
                                    [f"https://www.mycareersfuture.gov.sg/sitemap-{i}.xml" for i in range(1, 7)]),
    "Emploitic (Algérie)": ("emploitic.com", r"emploitic\.com/(?:entreprises/[^/]+/)?offres-d-emploi/[^/]+/(.+)-[a-z0-9]{5}$",
                            ["https://emploitic.com/sitemap-jobs.xml"]),
    "HR.ge (Géorgie)": ("www.hr.ge", r"hr\.ge/announcement/\d+/(.+)$", ["https://api.p.hr.ge/public-portal/tenant/1/api/v3/seo/sitemap"]),
    "Vrabotuvanje (Macédoine du Nord)": ("www.vrabotuvanje.com.mk", r"vrabotuvanje\.com\.mk/rabota/[0-9a-f-]{36}/(.+)$"),
    "Jobbird (Pays-Bas)": ("www.jobbird.com", r"jobbird\.com/nl/vacature/\d+-(.+)$",
                           [f"https://www.jobbird.com/nl/sitemaps/jobs.xml?page={i}" for i in range(1, 30)]),
}
# Faux amis : le mot « marketing » est dans le nom de l'entreprise, pas dans le poste.
EXCLURE = re.compile(r"call-center|telemarketing|marketing-services|geobpo|logistiek|magazijn|chauffeur|chofer|vendedor|promotor-a?-de-ventas|"
                     r"guardia|ejecutivo-a?-de-ventas|asesor-a?-de-ventas|agente-de-venta|operario|preventie|developer|ingenier|"
                     r"lärare|larare|saljare|säljare|doktorand|engineer|tehnoloog|teenindaja|moderator|architect|entwickler|keukenmedewerker|leerkracht|distributeur|software-engineer|full-stack|conductor|repartidor|cajero|almacen|mozo|limpieza|seguridad", re.I)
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
    (r"\bbrand(ing)?\b|\bbrend(is|i)?\b|brend-menejer|brand-manager|de-marca\b|chef-de-produit|product-marketing", "M1703"),
    (r"marketing-digital|digital-marketing|marketing-digitale|online-market|canales-digitales|medios-digitales|"
     r"performance-marketing|\bgrowth\b", "M1718"),
    (r"\bkommunikat|\bcomunicaci|\bcomunicaç|\bcommunication|\bcommunicatie|\bkommunikation|\bkomunik|\bpresse\b|"
     r"relations-publiques|public-relations|relaciones-publicas", "E1112"),
    (r"(?<!tele)marketing|mercadeo|marketeur|marketeer|turundus|marknadsf|marknads|markadss|маркетинг|marketinga|marketingu", "M1705"),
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


def collecter(nom, domaine, motif, depart=None, defaut=None):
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
            code = None if EXCLURE.search(slug) else (rome(slug) or defaut)
            if code:
                offres[loc] = (slug, code, mod)
    print(f"{nom} : {lus} sitemaps lus, {len(offres)} offres marketing")
    # Les plus récentes d'abord, quand le sitemap donne une date.
    garder = sorted(offres.items(), key=lambda kv: kv[1][2], reverse=True)[:MAX_PAR_SITE]
    return [{"source": nom, "id": re.sub(r"\W+", "", loc)[-40:], "rome": code,
             "titre": slug.replace("-", " ").strip().capitalize(), "entreprise": "", "ville": nom.split("(")[-1].rstrip(")"),
             "departement": "", "contrat": "", "date": mod or f"{date.today()}", "salaire": "", "url": loc}
            for loc, (slug, code, mod) in garder]


def slugifier(t):
    return re.sub(r"[^a-z0-9åäöéü]+", "-", (t or "").lower()).strip("-")


def jobtech():
    """Suède : API publique d'Arbetsförmedlingen (JobTech, sans clé), recherche par mots-clés."""
    nom, vus, out = "Platsbanken (Suède)", set(), []
    for q, defaut in [("marknadsföring", "M1705"), ("marknadsförare", "M1705"), ("kommunikatör", "E1112"),
                      ("digital marketing", "M1718"), ("sociala medier", "E1124"), ("SEO", "E1405"),
                      ("varumärke", "M1703"), ("e-handel", "E1113"), ("content", "E1406"), ("event", "E1107")]:
        for debut in range(0, 500, 100):
            r = requests.get("https://jobsearch.api.jobtechdev.se/search", headers=UA, timeout=30,
                             params={"q": q, "limit": 100, "offset": debut})
            r.raise_for_status()
            hits = r.json().get("hits", [])
            for h in hits:
                if h["id"] in vus:
                    continue
                vus.add(h["id"])
                slug = slugifier(h.get("headline"))
                code = None if EXCLURE.search(slug) else rome(slug)
                if not code:
                    continue
                out.append({"source": nom, "id": str(h["id"]), "rome": code, "titre": h.get("headline") or "",
                            "entreprise": (h.get("employer") or {}).get("name") or "",
                            "ville": (h.get("workplace_address") or {}).get("municipality") or "Suède",
                            "departement": "", "contrat": "", "date": (h.get("publication_date") or "")[:10],
                            "salaire": "", "url": h.get("webpage_url") or ""})
            time.sleep(1)
            if len(hits) < 100:
                break
    print(f"{nom} : {len(out)} offres")
    return out


def arbeitnow():
    """Allemagne (surtout) : API publique d'Arbeitnow, sans clé ; on garde les intitulés marketing."""
    nom, out = "Arbeitnow (Allemagne)", []
    for page in range(1, 40):
        r = requests.get("https://www.arbeitnow.com/api/job-board-api", headers=UA, timeout=30, params={"page": page})
        r.raise_for_status()
        data = r.json().get("data", [])
        if not data:
            break
        for j in data:
            slug = slugifier(j.get("title"))
            code = None if EXCLURE.search(slug) else rome(slug)
            if code:
                out.append({"source": nom, "id": j["slug"][-40:], "rome": code, "titre": j.get("title") or "",
                            "entreprise": j.get("company_name") or "", "ville": j.get("location") or "Allemagne",
                            "departement": "", "contrat": "", "date": date.fromtimestamp(j.get("created_at", 0)).isoformat(),
                            "salaire": "", "url": j.get("url") or ""})
        time.sleep(1)
    print(f"{nom} : {len(out)} offres marketing")
    return out


def main():
    lignes = []
    for f in (jobtech, arbeitnow):
        try:
            lignes += f()
        except Exception as e:
            print(f"{f.__name__} : échec ({e})")
    for nom, (domaine, motif, *reste) in SITES.items():
        try:
            lignes += collecter(nom, domaine, motif, *reste)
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
