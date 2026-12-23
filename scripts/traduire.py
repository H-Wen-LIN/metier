r"""Traduit en français les intitulés des offres étrangères de data/resume.json (champ « titre_fr »).

Usage :
    python scripts/traduire.py

Traduction automatique hors ligne (modèles Argos Translate / OpenNMT, libres, qui tournent sur la
machine : aucun titre n'est envoyé à un service en ligne). Passage par l'anglais : langue -> en -> fr.
Les traductions sont gardées dans data/traductions.json : un titre déjà vu n'est jamais retraduit,
la veille quotidienne ne traduit que les nouveaux.

Dépendances (à part, lourdes) : pip install ctranslate2 sentencepiece sacremoses packaging
                                 pip install --no-deps argostranslate
Les modèles (~100 Mo par langue) sont téléchargés dans .modeles/ (non versionné) au premier passage.
"""
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
RESUME = RACINE / "data" / "resume.json"
CACHE = RACINE / "data" / "traductions.json"
MODELES = RACINE / ".modeles"
INDEX = "https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json"

# Pays (tel qu'affiché sur le site) -> langue des intitulés. Absent = pas de traduction (France, Tunisie…).
LANGUE = {
    "Royaume-Uni": "en", "États-Unis": "en", "Canada": "en", "Australie": "en", "Inde": "en",
    "Nouvelle-Zélande": "en", "Singapour": "en", "Afrique du Sud": "en",
    "Espagne": "es", "Argentine": "es", "Chili": "es", "Pérou": "es", "Mexique": "es",
    "Brésil": "pt", "Portugal": "pt", "Pologne": "pl", "Allemagne": "de", "Autriche": "de",
    "Roumanie": "ro", "Pays-Bas": "nl", "Italie": "it", "Lettonie": "lv", "Estonie": "et",
    "Belgique": "nl", "Suisse": "de",
    "Lituanie": "lt", "Équateur": "es", "Panama": "es", "Venezuela": "es", "Serbie": "sr", "Hongrie": "hu", "Nigeria": "en", "Ghana": "en", "Kenya": "en", "Ouganda": "en", "Égypte": "en", "Arabie saoudite": "en", "Pakistan": "en", "Vietnam": "vi", "Suède": "sv", "Colombie": "es", "Croatie": "hr", "Bulgarie": "bg", "Malaisie": "en", "Népal": "en", "Islande": "is", "Macédoine du Nord": "mk",
}
# Belgique et Suisse publient aussi en français : on ne traduit que ce qui n'a pas l'air français.
FRANCAIS = re.compile(r"[éèêàçù]|\b(charg[ée]|responsable|assistant[e]?|chef|stagiaire|stage|alternan|"
                      r"commercial|d[ée]veloppeur|conseill|gestionnaire|de la|du|des|en)\b", re.I)
NEERLANDAIS = re.compile(r"\b(medewerker|verantwoordelijke|stagiair|communicatie|marketeer|adviseur|"
                         r"verkoop|met|voor|van|het|bij|deeltijds|voltijds)\b", re.I)
ALLEMAND = re.compile(r"\b(m/w/d|w/m/d|mitarbeiter|leiter|referent|praktikum|werkstudent|und|für)\b", re.I)

# Termes que le métier garde en anglais ; la traduction automatique les « francise » mal.
CORRECTIONS = [
    (r"\bcommercialisation\b|\bmercatique\b", "marketing"),
    (r"\bmédias sociaux\b", "réseaux sociaux"),
    (r"\bgestionnaire de marque\b", "brand manager"),
    (r"\bgestionnaire de communauté\b", "community manager"),
    (r"\bstagiaire\b|\binterne\b", "stagiaire"),
    (r"\bChef de file de\b", "Responsable"),
    (r"\s*\?\?\s*", " | "),
    (r"\b[àa] la marketing\b|\bde la marketing\b", "marketing"),
    (r"\bAnalyseur\b", "Analyste"),
    (r"\bmarketing numérique\b", "marketing digital"),
    (r"\bmarketing commercial\b", "trade marketing"),
    (r"\(m/f/d\)|\(m/w/d\)|\bm v x\b", ""),
    (r"\bArrière de la maison\b", "Back-office"),
]
GARDER = re.compile(r"\b(marketing|crm|seo|sea|brand|community|e-?commerce|growth|ux|ui)\b", re.I)


def paysOffre(o):
    s = o.get("source") or ""
    m = re.search(r"\(([^)]+)\)$", s) or re.match(r"^Adzuna (.+)$", s)
    return m.group(1) if m else "France"


def langue(o):
    pays, t = paysOffre(o), o.get("intitule") or ""
    lg = LANGUE.get(pays)
    if pays == "Belgique" and (FRANCAIS.search(t) and not NEERLANDAIS.search(t)):
        return None
    if pays == "Suisse" and not ALLEMAND.search(t):
        return None if FRANCAIS.search(t) else "en"
    return lg


def installer(depuis, vers):
    """-> dossier du modèle depuis->vers, téléchargé au besoin."""
    MODELES.mkdir(exist_ok=True)
    deja = [p for p in MODELES.iterdir() if p.is_dir() and re.match(rf"(translate-)?{depuis}_{vers}\b", p.name)]
    if deja:
        return deja[0]
    index = json.loads(urllib.request.urlopen(INDEX, timeout=60).read())
    paquet = next((p for p in index if p["from_code"] == depuis and p["to_code"] == vers), None)
    if paquet is None:
        return None
    zip_ = MODELES / f"{depuis}_{vers}.zip"
    print(f"  téléchargement du modèle {depuis}->{vers}…")
    urllib.request.urlretrieve(paquet["links"][0], zip_)
    with zipfile.ZipFile(zip_) as z:
        racine = z.namelist()[0].split("/")[0]
        z.extractall(MODELES)
    zip_.unlink()
    return MODELES / racine


class Traducteur:
    def __init__(self):
        self.m = {}

    def charger(self, depuis, vers):
        if (depuis, vers) not in self.m:
            import ctranslate2
            from argostranslate.tokenizer import BPETokenizer, SentencePieceTokenizer
            d = installer(depuis, vers)
            if d is None:
                self.m[(depuis, vers)] = None
            else:
                tok = (SentencePieceTokenizer(d / "sentencepiece.model") if (d / "sentencepiece.model").exists()
                       else BPETokenizer(d / "bpe.model", depuis, vers))
                self.m[(depuis, vers)] = (ctranslate2.Translator(str(d / "model"), device="cpu", compute_type="int8"), tok)
        return self.m[(depuis, vers)]

    def traduire(self, textes, depuis, vers):
        mt = self.charger(depuis, vers)
        if mt is None:
            return [None] * len(textes)
        modele, tok = mt
        res = modele.translate_batch([tok.encode(t) for t in textes], beam_size=2,
                                     max_decoding_length=64, max_batch_size=64)
        return [tok.decode(r.hypotheses[0]).strip() for r in res]


def nettoyer(original, fr):
    if not fr:
        return None
    for motif, rempl in CORRECTIONS:
        if rempl == "trade marketing" and not re.search(r"trade", original, re.I):
            continue
        if rempl != "marketing" or re.search(r"marke?t", original, re.I):
            fr = re.sub(motif, rempl, fr, flags=re.I)
    fr = re.sub(r"\s+", " ", fr).strip(" -|")
    if not fr or fr.lower() == original.lower():
        return None
    return fr[0].upper() + fr[1:]


# Géorgie : HR.ge écrit ses adresses en géorgien translittéré, sans modèle de traduction disponible.
# Glossaire des mots du métier ; le géorgien place le complément avant le nom (« marketingis menejeri »
# = « responsable du marketing »), d'où l'ordre inversé. Un mot inconnu : pas de traduction du tout.
GLOSSAIRE_KA = {"marketingis": "marketing", "marketingi": "marketing", "menejeri": "responsable", "menejers": "responsable",
    "brendis": "de marque", "brend": "de marque", "brendsefi": "chef de marque", "cifruli": "digital", "specialisti": "spécialiste",
    "asistenti": "assistant", "ufrosi": "senior", "umcrosi": "junior", "konsultanti": "conseiller", "ambasadori": "ambassadeur",
    "smm": "SMM", "seo": "SEO", "kontentis": "de contenu", "kontent": "de contenu", "menejeri-": "responsable", "da": "et",
    "komunikaciebis": "communication", "pr": "RP", "reklamis": "publicité", "gayidvebis": "commercial", "produqtis": "produit",
    "analitikosi": "analyste", "koordinatori": "coordinateur", "xelmZRvaneli": "directeur", "xelmzRvaneli": "directeur",
    "dizaineri": "designer", "komunikaciis": "communication", "menejeris": "du responsable", "proeqtis": "de projet",
    "junior": "junior", "senior": "senior", "crm": "CRM", "operatori": "opérateur", "marketingisa": "marketing", "produqtebis": "produits",
    "ganvitarebis": "développement", "monacemta": "données", "samedicino": "médical", "warmomadgeneli": "délégué", "onlain": "en ligne",
    "kontent": "de contenu", "ai": "IA", "grafikuli": "graphique", "socialuri": "réseaux sociaux", "mediis": "médias", "stajiori": "stagiaire"}

def georgien(t):
    mots = [m for m in re.split(r"[\s-]+", t.strip()) if m]
    if not mots or any(m.lower() not in {k.lower() for k in GLOSSAIRE_KA} for m in mots):
        return None
    bas = {k.lower(): v for k, v in GLOSSAIRE_KA.items()}
    fr = " ".join(bas[m.lower()] for m in reversed(mots))
    return fr[:1].upper() + fr[1:]


def main():
    resume = json.loads(RESUME.read_text(encoding="utf-8"))
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    a_faire = {}
    for o in resume["offres"]:
        lg, t = langue(o), (o.get("intitule") or "").strip()
        if lg and t and t not in cache:
            a_faire.setdefault(lg, set()).add(t)
    # Corrections relues sur tout le cache : une règle ajoutée s'applique aussi aux titres déjà traduits.
    cache = {k: (nettoyer(k, v) or "") if v else v for k, v in cache.items()}
    tr = Traducteur()
    for lg, titres in a_faire.items():
        titres = sorted(titres)
        print(f"{lg} : {len(titres)} intitulés à traduire")
        try:
            en = titres if lg == "en" else tr.traduire(titres, lg, "en")
            fr = tr.traduire([e or "" for e in en], "en", "fr")
        except Exception as e:                       # un modèle absent ou en panne n'arrête pas la veille
            print(f"  échec ({e})")
            continue
        for t, f in zip(titres, fr):
            cache[t] = nettoyer(t, f) or ""
    n = 0
    for o in resume["offres"]:
        f = cache.get((o.get("intitule") or "").strip()) if langue(o) else None
        if not f and paysOffre(o) == "Géorgie":
            f = georgien(o.get("intitule") or "")
        if f:
            o["titre_fr"] = f
            n += 1
        else:
            o.pop("titre_fr", None)
    # On ne garde en cache que les titres encore en ligne : le fichier ne grossit pas sans fin.
    vivants = {(o.get("intitule") or "").strip() for o in resume["offres"]}
    cache = {k: v for k, v in cache.items() if k in vivants}
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
    RESUME.write_text(json.dumps(resume, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{n} offres avec un intitulé traduit (cache : {len(cache)} titres)")


if __name__ == "__main__":
    sys.exit(main())
