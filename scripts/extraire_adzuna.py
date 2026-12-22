r"""Récupère les nouvelles offres Adzuna (France) des métiers suivis et les enregistre dans data/adzuna/.

Usage :
    .venv\Scripts\python.exe scripts\extraire_adzuna.py                 # tous les métiers de REQUETES
    .venv\Scripts\python.exe scripts\extraire_adzuna.py --verifier      # teste seulement les clés
    .venv\Scripts\python.exe scripts\extraire_adzuna.py --rome M1718    # un seul code, pour essayer

Ce que ça écrit :
    data/adzuna/<AAAA-MM>/<ROME>.jsonl   une ligne par offre (JSON tel que l'API le renvoie),
                                         écrite la première fois qu'on la voit
    data/adzuna/serie.csv                une ligne par métier et par jour : total annoncé,
                                         récupérées, nouvelles

Adzuna n'a pas de code ROME : chaque métier est une ou plusieurs recherches de mots dans le
titre (REQUETES), à affiner en lisant les titres renvoyés. Les offres des deux derniers jours,
triées par date, 50 par page, jusqu'à `pages` pages : la pagination s'arrête dès qu'une page
n'est pas pleine. Environ 40 appels par jour, ~1 200 par mois, sous le quota gratuit (2 500).

Conditions d'utilisation (voir guide-adzuna.md) : afficher ces offres est permis avec la mention
« Jobs by Adzuna » ; en tirer des statistiques publiées (comptages, salaires) demande l'accord écrit
d'Adzuna. C'est pourquoi ces données restent hors de data/brut et de data/resume.json.

Clés lues dans .env ou dans l'environnement (secrets GitHub Actions) : ADZUNA_APP_ID, ADZUNA_APP_KEY.
Sans clés, le script le dit et s'arrête sans erreur : la veille France Travail n'en dépend pas.
"""
import argparse
import csv
import json
import os
import sys
import time
from datetime import date
from pathlib import Path

import requests
from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extraire import METIERS  # noqa: E402  (les libellés des métiers suivis)

RACINE = Path(__file__).resolve().parent.parent
load_dotenv(RACINE / ".env")

API = "https://api.adzuna.com/v1/api"
PAR_PAGE = 50
DOSSIER = RACINE / "data" / "adzuna"


def R(*titres, exclure=(), pages=1):
    """Une entrée de REQUETES : les recherches à faire pour un métier.

    titres  : chaque chaîne est une recherche Adzuna `title_only` ; tous ses mots doivent figurer
              dans le titre (« directeur marketing » = directeur ET marketing). Plusieurs chaînes
              = plusieurs recherches, réunies.
    exclure : mots qui écartent une offre s'ils sont dans son TITRE. Filtré ici, pas par l'API :
              le `what_exclude` d'Adzuna regarde aussi la description et écarte trop d'offres
              (« directeur marketing » : 42 offres sur 30 jours, 9 avec what_exclude=digital).
    pages   : pages de 50 offres au plus, par recherche ; à relever si un métier dépasse 50 offres
              en deux jours (voir total_annonce dans data/adzuna/serie.csv).
    """
    return {"titres": list(titres), "exclure": list(exclure), "pages": pages}


# Code ROME -> recherches Adzuna. Volumes du 06/10/2026, offres des deux derniers jours, en commentaire.
REQUETES = {
    # Cœur marketing
    "M1718": R("marketing digital", exclure=("directeur", "directrice", "responsable", "head")),   # 36
    "M1716": R("directeur marketing digital", "responsable marketing digital"),                   # 1 + 3
    "M1705": R("responsable marketing", exclure=("digital",)),                                     # 13
    "M1703": R("chef produit", exclure=("digital",), pages=2),                                     # 66
    "M1620": R("assistant marketing", pages=2),                                                    # 50
    "M1706": R("promotion ventes"),
    "M1430": R("études marketing"),
    "M1711": R("directeur marketing", "head marketing", exclure=("digital",)),                     # 2 + 2
    # Digital, contenu, e-commerce
    "E1113": R("e-commerce", exclure=("assistant", "assistante"), pages=2),                        # 91
    "D1438": R("assistant e-commerce"),
    "E1101": R("community manager", pages=5),                                                      # 211
    "E1124": R("social media"),
    "E1405": R("SEO"),
    "M1886": R("chef projet web"),
    "M1426": R("chief digital"),                                    # rare : 1 offre sur 30 jours
    "M1719": R("influence"),                                                                       # 19
    "E1406": R("influenceur", "créateur contenu", "UGC"),                                          # 0 + 2 + 0
    # Communication et commerce, à la frontière
    "E1112": R("chargé communication", pages=2),                                                   # 97
    "E1103": R("relations presse", "relations publiques", "attaché presse"),                       # 38 sur 30 j
    "E1107": R("événementiel", pages=2),                                                           # 61
    "E1404": R("publicité"),
    "D1506": R("merchandising"),
    "D1415": R("CRM"),
}


# Pays étrangers : un pays par jour, à tour de rôle, offres des 12 derniers jours (le tour en fait 11).
# Avec la France (~40 appels/jour), on reste vers 2 200 appels par mois, sous le quota gratuit de 2 500.
# shortcut: 1 page de 50 par recherche et par passage ; relever `pages` si un métier sature (USA surtout).
PAYS = {"gb": "Royaume-Uni", "us": "États-Unis", "ca": "Canada", "au": "Australie", "in": "Inde", "pl": "Pologne", "br": "Brésil", "es": "Espagne", "de": "Allemagne", "be": "Belgique", "ch": "Suisse", "nl": "Pays-Bas", "it": "Italie", "at": "Autriche", "mx": "Mexique", "nz": "Nouvelle-Zélande", "sg": "Singapour", "za": "Afrique du Sud"}
REQUETES_EN = {
    "M1718": R("digital marketing", exclure=("director", "head", "manager")),
    "M1716": R("digital marketing manager", "head of digital"),
    "M1705": R("marketing manager", exclure=("digital", "product")),
    "M1703": R("brand manager"),
    "M1620": R("marketing assistant", "marketing intern"),
    "M1706": R("trade marketing"),
    "M1430": R("market research"),
    "M1711": R("marketing director", "head of marketing", exclure=("digital",)),
    "E1113": R("ecommerce", exclure=("assistant",)),
    "D1438": R("ecommerce assistant"),
    "E1101": R("community manager"),
    "E1124": R("social media"),
    "E1405": R("SEO"),
    "M1886": R("web project manager"),
    "M1426": R("chief digital officer"),
    "M1719": R("influencer marketing"),
    "E1406": R("content creator", "UGC"),
    "E1112": R("communications officer", "communications coordinator"),
    "E1103": R("public relations"),
    "E1107": R("event coordinator", "events manager"),
    "E1404": R("advertising"),
    "D1506": R("merchandiser"),
    "D1415": R("CRM"),
}

# Recherches dans la langue du pays ; un métier absent ici n'est pas cherché dans ce pays.
REQUETES_PAYS = {"br": {
    "M1718": R("marketing digital", exclure=("gerente", "coordenador", "diretor")),
    "M1705": R("gerente de marketing", "coordenador de marketing"),
    "M1620": R("assistente de marketing", "analista de marketing", "estágio marketing"),
    "M1711": R("diretor de marketing"),
    "M1706": R("trade marketing"),
    "M1430": R("pesquisa de mercado"),
    "E1113": R("e-commerce"),
    "E1124": R("social media"),
    "E1405": R("SEO"),
    "E1112": R("comunicação", exclure=("vendas",)),
    "E1107": R("eventos"),
    "E1404": R("publicidade"),
    "D1415": R("CRM"),
},
    "es": {
        "M1718": R("marketing digital", exclure=("director", "jefe", "responsable")),
        "M1705": R("responsable de marketing", "jefe de marketing"),
        "M1620": R("asistente de marketing", "técnico de marketing", "prácticas marketing", "becario marketing"),
        "M1711": R("director de marketing"),
        "M1703": R("brand manager", "product manager marketing"),
        "M1706": R("trade marketing"),
        "E1113": R("ecommerce", "e-commerce"),
        "E1101": R("community manager"),
        "E1124": R("redes sociales", "social media"),
        "E1405": R("SEO"),
        "E1112": R("comunicación", exclure=("ventas",)),
        "E1107": R("eventos"),
        "E1404": R("publicidad"),
        "D1415": R("CRM"),
    },
    "de": {
        "M1718": R("online marketing", "digital marketing", exclure=("leiter", "head")),
        "M1705": R("marketing manager", exclure=("digital", "online")),
        "M1620": R("marketing assistent", "praktikum marketing", "werkstudent marketing"),
        "M1711": R("leiter marketing", "head of marketing"),
        "M1703": R("produktmanager", "brand manager"),
        "M1706": R("trade marketing"),
        "E1113": R("e-commerce"),
        "E1124": R("social media"),
        "E1405": R("SEO"),
        "E1112": R("kommunikation", "pr referent"),
        "E1107": R("event manager", "veranstaltung"),
        "D1415": R("CRM"),
    },
}
REQUETES_PAYS["nl"] = {
    "M1718": R("online marketeer", "digital marketeer"),
    "M1705": R("marketing manager", "marketeer", exclure=("online", "digital")),
    "M1620": R("marketing assistent", "stage marketing", "marketing medewerker"),
    "M1703": R("brand manager", "productmanager"),
    "E1124": R("social media"),
    "E1406": R("content marketeer", "contentmaker"),
    "E1112": R("communicatieadviseur", "communicatiemedewerker"),
    "E1405": R("SEO"),
    "E1113": R("e-commerce"),
    "E1107": R("evenementen"),
    "D1415": R("CRM"),
}
REQUETES_PAYS["it"] = {
    "M1718": R("marketing digitale", "digital marketing"),
    "M1705": R("marketing manager", "responsabile marketing"),
    "M1620": R("assistente marketing", "stage marketing", "tirocinio marketing"),
    "M1703": R("brand manager", "product manager marketing"),
    "M1706": R("trade marketing"),
    "E1124": R("social media"),
    "E1112": R("comunicazione"),
    "E1405": R("SEO"),
    "E1113": R("e-commerce"),
    "E1107": R("eventi"),
    "D1415": R("CRM"),
}
REQUETES_PAYS["be"] = REQUETES                       # Belgique : recherches françaises
REQUETES_PAYS["ch"] = {c: R(*(REQUETES_PAYS["de"].get(c, R())["titres"] + REQUETES[c]["titres"]),
                            exclure=REQUETES[c]["exclure"]) for c in REQUETES}   # Suisse : allemand + français
REQUETES_PAYS["be"] = {c: R(*(REQUETES[c]["titres"] + REQUETES_PAYS["nl"].get(c, R())["titres"]),
                            exclure=REQUETES[c]["exclure"]) for c in REQUETES}   # Belgique : français + néerlandais
REQUETES_PAYS["at"] = REQUETES_PAYS["de"]                # Autriche : allemand
REQUETES_PAYS["mx"] = REQUETES_PAYS["es"]                # Mexique : espagnol


def cles():
    app_id, app_key = os.getenv("ADZUNA_APP_ID"), os.getenv("ADZUNA_APP_KEY")
    if not app_id or not app_key or app_key.startswith("xxxx"):
        return None
    return {"app_id": app_id, "app_key": app_key}


def appeler(chemin, params):
    r = requests.get(f"{API}/{chemin}", params=params, headers={"Accept": "application/json"}, timeout=30)
    if r.status_code != 200:
        raise RuntimeError(f"{r.status_code} : {r.text[:200]}")
    return r.json()


def ids_connus():
    """Tous les identifiants Adzuna déjà enregistrés, pour ne rien écrire deux fois."""
    vus = set()
    for f in DOSSIER.glob("*/*.jsonl"):
        with f.open(encoding="utf-8") as fh:
            for ligne in fh:
                if ligne.strip():
                    vus.add(json.loads(ligne)["id"])
    return vus


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--verifier", action="store_true", help="teste seulement les clés")
    ap.add_argument("--rome", default="", help="un seul code ROME de REQUETES, pour essayer")
    ap.add_argument("--pays", default="", help="fr, un pays de PAYS, ou « tous » ; par défaut : la France puis le pays du jour")
    args = ap.parse_args()

    c = cles()
    if c is None:
        print("Adzuna : clés absentes (ADZUNA_APP_ID, ADZUNA_APP_KEY), rien à faire.")
        return
    try:
        version = appeler("version", c)
    except RuntimeError as e:
        sys.exit(f"Adzuna : clés refusées ou API indisponible ({e}).")
    print(f"Connexion à l'API Adzuna : OK (version {version.get('api_version')})")
    if args.verifier:
        return
    if args.rome and args.rome not in REQUETES:
        sys.exit(f"{args.rome} n'est pas dans REQUETES (scripts/extraire_adzuna.py).")
    codes = [args.rome] if args.rome else list(REQUETES)

    aujourdhui = f"{date.today():%Y-%m-%d}"
    (DOSSIER / aujourdhui[:7]).mkdir(parents=True, exist_ok=True)
    vus = ids_connus()

    lignes_serie = []
    arret = None
    pays_du_jour = list(PAYS)[date.today().toordinal() % len(PAYS)]
    # La Belgique revient en plus tous les 3 jours (offres des 12 derniers jours : rien ne se perd).
    extra = ["be"] if date.today().toordinal() % 3 == 0 and pays_du_jour != "be" else []
    tours = ["fr", *PAYS] if args.pays == "tous" else [args.pays] if args.pays else ["fr", pays_du_jour, *extra]
    for code, pays in [(c_, p_) for p_ in tours for c_ in codes]:
        req = REQUETES[code] if pays == "fr" else REQUETES_PAYS.get(pays, REQUETES_EN).get(code)
        if req is None:
            continue
        total, offres = 0, {}
        for titre in req["titres"]:
            for page in range(1, req["pages"] + 1):
                params = dict(c, title_only=titre, results_per_page=PAR_PAGE,
                              sort_by="date", max_days_old=2 if pays == "fr" else 12)
                try:
                    reponse = appeler(f"jobs/{pays}/search/{page}", params)
                except RuntimeError as e:             # quota atteint, panne : on garde ce qu'on a
                    arret = f"{code}  arrêt : {e}"
                    break
                if page == 1:
                    total += reponse.get("count") or 0
                lot = reponse.get("results", [])
                for o in lot:
                    if not any(m in o.get("title", "").lower() for m in req["exclure"]):
                        offres.setdefault(o["id"], o)
                time.sleep(2.5)                       # 25 appels par minute au plus
                if len(lot) < PAR_PAGE:
                    break
            if arret:
                break
        if arret:
            print(arret)
            break
        nouvelles = 0
        nom = f"{code}.jsonl" if pays == "fr" else f"{pays}-{code}.jsonl"
        with (DOSSIER / aujourdhui[:7] / nom).open("a", encoding="utf-8") as brut:
            for o in offres.values():
                if o["id"] not in vus:
                    vus.add(o["id"])
                    nouvelles += 1
                    brut.write(json.dumps({"id": o["id"], "vu_le": aujourdhui, "rome": code, "pays": pays,
                                           "requete": req, "offre": o},
                                          ensure_ascii=False) + "\n")
        lignes_serie.append([aujourdhui, code if pays == "fr" else f"{pays}-{code}", total, len(offres), nouvelles])
        print(f"{pays} {code}  {METIERS[code][0]:<48} {total:4d} annoncées, {len(offres):3d} gardées, "
              f"{nouvelles:3d} nouvelles")

    serie = DOSSIER / "serie.csv"
    lignes = []
    if serie.exists():
        with serie.open(encoding="utf-8") as f:
            lignes = [r for r in csv.reader(f)][1:]
    # Si on relance le même jour, la ligne du jour est remplacée, pas doublée.
    faits = {r[1] for r in lignes_serie}
    lignes = [r for r in lignes if not (r[0] == aujourdhui and r[1] in faits)] + lignes_serie
    with serie.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["date", "rome", "total_annonce", "recuperees", "nouvelles"])
        w.writerows(sorted(lignes))

    print(f"\n{aujourdhui} : Adzuna, {sum(r[4] for r in lignes_serie)} nouvelles offres "
          f"sur {len(lignes_serie)} métiers.")


if __name__ == "__main__":
    main()
