"""Retire les offres qui ne sont pas des métiers du marketing ou de la communication.

Les sites étrangers sont lus par l'adresse de leurs annonces : un intitulé comme
« Java Developer » ou « Warehouse associate » peut y passer le premier tri.
Règle : un intitulé qui nomme un métier technique ou hors marketing est retiré,
sauf s'il nomme aussi un métier marketing (« Business developer », « Content
creator - Front end », « Développeur marketing » restent).
"""
import re

HORS = re.compile(
    r"\b(java|python|php|\.net|react|angular|node\.?js|devops|sysadmin|full[ -]?stack|front[ -]?end|back[ -]?end|frontal)\b"
    r"|\b(software|data|ai|qa|test|service|field|cloud|site|civil|mechanical|electrical)\s+engineer"
    r"|\bengineer(ing)?\b|\bing[ée]nieur|\bingeniero|\barchitect|\barchitecte|\barquitect"
    r"|\b(d[ée]veloppeur|developer|desarrollador|programador|programmer|programista|entwickler)\b"
    r"|\btesteu?r|\bqa\b|\btechnici[ae]n|\bt[ée]cnico\b|\bwarehouse|\bentrep[oô]t|\bcariste|\bnurse|\binfirmi"
    r"|\benfermer|\bcontable|\bcontador|\baccountant|\bcomptable|\bdriver\b|\bchauffeur|\bcocinero|\bcamarero|\bm[ée]cani",
    re.I)
MARKETING = re.compile(
    r"marketing|mercadeo|marketeu?r|seo|sea\b|sem\b|content|contenu|brand|marque|communica|comunica|crm|growth|social|"
    r"community|digital|num[ée]rique|ads\b|e-?mail|campa|business develop|d[ée]veloppeur (commercial|d'affaires|marketing)|"
    r"chef de (produit|projet marketing)|product marketing|media|m[ée]dia|publicit|evento|[ée]v[ée]nement|event|trade|merchandis|commercial|affaires|vente|sales",
    re.I)


# Métiers sans rapport, retirés même si l'intitulé contient « marketing » : sur certains sites
# (MyCareersFuture), l'adresse colle le nom de l'employeur au titre (« Class 4 lorry driver ng nam bee marketing »).
TOUJOURS_HORS = re.compile(
    r"\b(driver|lorry|forklift|cleaner|cleaning|cook|kitchen|chef de cuisine|cuisinier|dishwash|nurse|infirmi|"
    r"security (guard|officer)|warehouse|storekeeper|chauffeur|plumber|plombier|electrician|[ée]lectricien|welder|"
    r"mechanic|m[ée]canicien|waiter|serveur|barista|housekeep|"
    r"accountant|comptable|cashier|caissi[eè]re?|physiotherap|pharmacist|doctor|dentist)\b", re.I)


def hors_metier(o):
    t = " ".join(filter(None, [o.get("intitule"), o.get("titre_fr")]))
    return bool(TOUJOURS_HORS.search(t)) or (bool(HORS.search(t)) and not MARKETING.search(t))


if __name__ == "__main__":
    import json, pathlib
    p = pathlib.Path(__file__).resolve().parent.parent / "data" / "resume.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    avant = len(d["offres"])
    retirees = [o for o in d["offres"] if hors_metier(o)]
    d["offres"] = [o for o in d["offres"] if not hors_metier(o)]
    for s in d.get("sources", []):
        s["offres"] = sum(1 for o in d["offres"] if (o.get("source") or "France Travail") == s["nom"])
    for m in d.get("metiers", []):
        m["actives"] = sum(1 for o in d["offres"] if o.get("rome") == m["code"])
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{avant - len(d['offres'])} offres hors métier retirées sur {avant}")
    for o in retirees[:40]:
        print(" -", o.get("intitule"))
