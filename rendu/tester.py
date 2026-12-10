r"""Le dossier — partie 4 : mettre les hypothèses H1 à H7 à l'épreuve des données.

Lit td1/base.csv et td1/trace.json (écrits par td1/preparer.py : la base figée du dossier) et produit :

    rendu/graphiques/h*.png   un graphique par hypothèse, avec sa phrase de lecture
    rendu/4_resultats.md      pour chaque hypothèse : H0/H1, test, statistique, p, taille d'effet,
                              verdict, puissance ; puis le texte rédigé rendu/interpretations/H<k>.md

Usage :
    python td1/preparer.py
    python rendu/tester.py

Les tests suivent le CM 2 : Welch pour deux moyennes, χ² sans correction de Yates pour deux
variables qualitatives (effectifs théoriques ≥ 5 vérifiés), régression simple pour deux
quantitatives ; chaque test donne sa taille d'effet, et sa puissance quand il ne rejette pas H0.
"""
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from scipy import stats  # noqa: E402

ICI = Path(__file__).resolve().parent
RACINE = ICI.parent
sys.path.insert(0, str(RACINE / "td1"))
import decrire  # noqa: E402
from decrire import BLEU, BLEU_CLAIR, GRIS, ORANGE, n, sauver, tableau_md  # noqa: E402
from preparer import cle_doublon as decrire_cle  # noqa: E402  (même règle de doublon que la base)

decrire.GRAPHIQUES = ICI / "graphiques"  # sauver() écrit dans le dossier du rendu
SEUIL = 0.05


# ---------------------------------------------------------------- puissance et effets
def puissance_t(d, n1, n2):
    """Puissance d'un test t bilatéral à 5 % pour un effet d (loi de Student décentrée)."""
    ddl = n1 + n2 - 2
    nc = abs(d) * np.sqrt(n1 * n2 / (n1 + n2))
    tc = stats.t.ppf(1 - SEUIL / 2, ddl)
    return 1 - stats.nct.cdf(tc, ddl, nc) + stats.nct.cdf(-tc, ddl, nc)


def puissance_chi2(w, N, ddl):
    """Puissance d'un χ² à 5 % pour un effet w (= V de Cramér quand le tableau a 2 colonnes)."""
    return 1 - stats.ncx2.cdf(stats.chi2.ppf(1 - SEUIL, ddl), ddl, w * w * N)


def n_par_groupe_t(d):
    """Effectif par groupe pour atteindre 80 % de puissance avec un effet d."""
    if abs(d) < 0.01:
        return None
    k = 2
    while puissance_t(d, k, k) < 0.8:
        k += 1
    return k


# La table du CM 2 : 64 par groupe pour un effet moyen en t ; 88 au total pour un χ² 2×2 moyen.
assert abs(puissance_t(0.5, 64, 64) - 0.80) < 0.01
assert abs(puissance_chi2(0.3, 88, 1) - 0.80) < 0.02


def taille(x, seuils):
    """Seuils de Cohen (1988), ceux du CM 2 : négligeable / petit / moyen / grand."""
    a = abs(x)
    return ("négligeable", "petit", "moyen", "grand")[sum(a >= s for s in seuils)]


def p_txt(p):
    return "p < 0,001" if p < 0.001 else f"p = {n(p, 3)}"


def verdict(p):
    return ("**p < 0,05 : on rejette H0.**" if p < SEUIL
            else "**p ≥ 0,05 : on ne rejette pas H0** (ce qui ne prouve pas l'égalité).")


def welch(a, b):
    t, p = stats.ttest_ind(a, b, equal_var=False)
    sd = np.sqrt(((len(a) - 1) * a.var(ddof=1) + (len(b) - 1) * b.var(ddof=1)) / (len(a) + len(b) - 2))
    d = (a.mean() - b.mean()) / sd
    mw = stats.mannwhitneyu(a, b, alternative="two-sided").pvalue
    return {"t": t, "p": p, "d": d, "mw": mw, "puissance": puissance_t(d, len(a), len(b)),
            "ddl": len(a) + len(b) - 2}


def khi2(tab):
    chi, p, ddl, attendu = stats.chi2_contingency(tab.values, correction=False)
    N = tab.values.sum()
    v = np.sqrt(chi / (N * (min(tab.shape) - 1)))
    return {"chi2": chi, "p": p, "ddl": ddl, "v": v, "N": N, "min_attendu": attendu.min(),
            "puissance": puissance_chi2(v, N, ddl)}


def ligne_welch(r, nom_a, nom_b):
    s = (f"Welch : t = {n(r['t'], 2)}, {p_txt(r['p'])} ; d de Cohen = {n(r['d'], 2)} "
         f"(effet {taille(r['d'], (0.2, 0.5, 0.8))}) ; Mann-Whitney, en contrôle : {p_txt(r['mw'])}. ")
    s += verdict(r["p"])
    if r["p"] >= SEUIL:
        k = n_par_groupe_t(r["d"])
        s += (f" Puissance pour l'effet observé : {n(100 * r['puissance'])} % ; "
              + (f"il faudrait environ {n(k)} offres par groupe pour la porter à 80 %." if k
                 else "l'effet observé est nul."))
    return s


def ligne_khi2(r):
    s = (f"χ² = {n(r['chi2'], 2)}, {r['ddl']} ddl, {p_txt(r['p'])}, N = {n(r['N'])} ; "
         f"V de Cramér = {n(r['v'], 2)} (effet {taille(r['v'], (0.1, 0.3, 0.5))}) ; "
         f"plus petit effectif théorique : {n(r['min_attendu'], 1)}"
         + (" (≥ 5 : condition remplie). " if r["min_attendu"] >= 5
            else " (< 5 : condition non remplie, résultat fragile). "))
    s += verdict(r["p"])
    if r["p"] >= SEUIL:
        s += f" Puissance pour l'effet observé : {n(100 * r['puissance'])} %."
    return s


def barres_pct(ax, tab, titre):
    """Part de la modalité « oui » (2e colonne) par groupe, avec l'effectif de chaque groupe."""
    part = tab.iloc[:, 1] / tab.sum(axis=1) * 100
    y = np.arange(len(part))[::-1]
    ax.barh(y, part.values, color=BLEU)
    ax.set_yticks(y, [f"{i} (n = {n(t)})" for i, t in zip(part.index, tab.sum(axis=1))])
    ax.set_xlim(0, max(part.max() * 1.3, 10))
    for yi, v, k in zip(y, part.values, tab.iloc[:, 1].values):
        ax.text(v + 0.5, yi, f"{n(v)} % ({n(k)})", va="center", fontsize=9)
    ax.set_xlabel("part des offres (%)")
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title(titre)


def boites(groupes, titre, fichier, lect, source):
    """Boîtes à moustaches horizontales du salaire, une par groupe (de bas en haut), effectif dans l'étiquette."""
    fig, ax = plt.subplots(figsize=(9, 3.6))
    fig.subplots_adjust(left=0.25, bottom=0.27, top=0.88)
    ax.boxplot(list(groupes.values()), orientation="horizontal", widths=0.5, patch_artist=True,
               boxprops={"facecolor": BLEU_CLAIR}, medianprops={"color": BLEU, "linewidth": 2})
    ax.set_yticks(range(1, len(groupes) + 1), [f"{k} (n = {len(v)})" for k, v in groupes.items()])
    ax.set_xlabel("salaire minimum affiché, brut annuel (€)")
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title(titre)
    return sauver(fig, fichier, lect, source)


def interpretation(k):
    f = ICI / "interpretations" / f"H{k}.md"
    return ["", f.read_text(encoding="utf-8").strip(), ""] if f.exists() else []


def h4_toutes(source):
    """H4 refait sur toutes les offres France Travail des 23 métiers : plus de données, même test.

    Adzuna et Welcome to the Jungle ne peuvent pas entrer : le télétravail n'y est jamais dit « non »
    (Adzuna ne le note que quand l'annonce le mentionne, Welcome to the Jungle jamais).
    shortcut: lit data/resume.json, qui suit la collecte ; figé tant que l'extraction quotidienne ne tourne pas.
    """
    resume = json.loads((RACINE / "data" / "resume.json").read_text(encoding="utf-8"))
    groupe = {m["code"]: m["groupe"] for m in resume["metiers"]}
    vues, lignes = set(), []
    for o in sorted((o for o in resume["offres"] if o.get("source", "France Travail") == "France Travail"),
                    key=lambda o: o.get("date") or "", reverse=True):
        cle = decrire_cle(o)
        if cle in vues:
            continue
        vues.add(cle)
        lignes.append({"groupe": groupe[o["rome"]], "m1705": o["rome"] == "M1705",
                       "tele": bool(o.get("teletravail")), "ia": "IA générative" in (o.get("outils") or [])})
    t = pd.DataFrame(lignes)
    perimetres = [("M1705 seul", t[t["m1705"]]), ("Cœur marketing (8 métiers)", t[t["groupe"] == "Marketing"]),
                  ("Digital (9 métiers)", t[t["groupe"] == "Digital"]), ("Frontière (6 métiers)", t[t["groupe"] == "Frontière"]),
                  ("Les 23 métiers", t)]
    lignes_tab, res = [], {}
    for nom, d in perimetres:
        tab = pd.crosstab(d["tele"], d["ia"]).reindex(index=[False, True], columns=[False, True], fill_value=0)
        r = khi2(tab)
        res[nom] = (tab, r)
        lignes_tab.append([nom, n(len(d)), n(tab.loc[True].sum()),
                           f"{n(tab.loc[False, True] / tab.loc[False].sum() * 100)} %",
                           f"{n(tab.loc[True, True] / tab.loc[True].sum() * 100)} %",
                           p_txt(r["p"]), n(r["v"], 2), n(r["min_attendu"], 1)])
    fig, ax = plt.subplots(figsize=(9, 4))
    fig.subplots_adjust(left=0.3, bottom=0.25, top=0.88)
    y = np.arange(len(perimetres))[::-1]
    for dec, tele, coul, lib in [(0.2, False, BLEU_CLAIR, "sans télétravail"), (-0.2, True, BLEU, "télétravail possible")]:
        v = [res[nom][0].loc[tele, True] / res[nom][0].loc[tele].sum() * 100 for nom, _ in perimetres]
        ax.barh(y + dec, v, height=0.38, color=coul, label=lib)
        for yi, vi in zip(y + dec, v):
            ax.text(vi + 0.3, yi, f"{n(vi)} %", va="center", fontsize=8.5)
    ax.set_yticks(y, [nom for nom, _ in perimetres])
    ax.set_xlabel("part des offres qui citent « IA » (%)")
    ax.legend(frameon=False, loc="lower right")
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title("H4 sur plus de données : « IA » citée selon le télétravail")
    tab_all, r_all = res["Les 23 métiers"]
    lect = (f"sur les {n(tab_all.values.sum())} offres France Travail des 23 métiers, "
            f"{n(tab_all.loc[True, True] / tab_all.loc[True].sum() * 100)} % des offres en télétravail citent l'IA, "
            f"contre {n(tab_all.loc[False, True] / tab_all.loc[False].sum() * 100)} % des autres.")
    g = sauver(fig, "h4_toutes_offres.png", lect,
               f"Données : dépôt metier, France Travail, offres actives au {pd.Timestamp(resume['date']):%d/%m/%Y}, sans doublon.")
    return ["", "#### Et avec toutes les données ?", "",
            "Le télétravail n'est renseigné que par France Travail : Adzuna ne le note que quand l'annonce en parle "
            "(jamais « non »), Welcome to the Jungle jamais. Plus de données, ici, ce sont donc **les offres France "
            f"Travail des 23 métiers suivis** ({n(len(t))} offres sans doublon au {pd.Timestamp(resume['date']):%d/%m/%Y}), "
            "au lieu des 209 offres M1705. Même test, mêmes mots.", "",
            tableau_md(pd.DataFrame(lignes_tab, columns=["Périmètre", "Offres", "En télétravail", "IA citée (sans télétravail)",
                                                         "IA citée (télétravail)", "χ²", "V", "Plus petit effectif théorique"])), "",
            f"![H4, toutes les offres]({g})", "", f"*Lecture : {lect}*", "", ligne_khi2(r_all)]


# ---------------------------------------------------------------- les hypothèses
def main():
    decrire.GRAPHIQUES.mkdir(exist_ok=True)
    base = pd.read_csv(RACINE / "td1" / "base.csv", dtype={"departement": str})
    trace = json.loads((RACINE / "td1" / "trace.json").read_text(encoding="utf-8"))
    dates = " ; ".join(f"{s['nom']} au {pd.Timestamp(s['date']):%d/%m/%Y}" for s in trace["sources"])
    source = f"Données : dépôt metier, M1705, sans doublon — {dates}."
    plt.rcParams.update({"font.size": 10, "axes.titlesize": 12, "axes.titleweight": "bold"})

    offres = base[~base["doublon"]].copy()
    offres["outils"] = offres["outils"].fillna("")
    sal = offres[offres["salarie"] & offres["salaire_min_annuel"].notna()]
    ft = offres[offres["source"] == "France Travail"]
    cite = lambda df, mot: df["outils"].str.split("|").apply(lambda l: mot in l)  # noqa: E731
    md, synthese = [], []

    # H1 — salaire : Adzuna vs France Travail
    a = sal.loc[sal["source"] == "Adzuna", "salaire_min_annuel"]
    f = sal.loc[sal["source"] == "France Travail", "salaire_min_annuel"]
    r = welch(a, f)
    lect = (f"médiane {n(f.median())} € sur France Travail, {n(a.median())} € sur Adzuna ; "
            f"moyennes {n(f.mean())} € et {n(a.mean())} €.")
    g = boites({"France Travail": f, "Adzuna": a}, "H1 — Salaire affiché selon la source",
               "h1_salaire_source.png", lect, source)
    synthese.append(["H1", "Welch", p_txt(r["p"]), f"d = {n(r['d'], 2)}", "rejetée" if r["p"] < SEUIL else "non rejetée"])
    md += ["### H1 — Les salaires affichés sont-ils plus élevés sur Adzuna que sur France Travail ?", "",
           "H0 : le salaire moyen affiché est le même sur les deux sources. H1 : il diffère.", "",
           f"Emplois salariés, sans doublon, avec un salaire exploitable : {n(len(f))} offres France Travail, "
           f"{n(len(a))} Adzuna. Welcome to the Jungle n'affiche aucun salaire.", "",
           f"![H1]({g})", "", f"*Lecture : {lect}*", "", ligne_welch(r, "Adzuna", "France Travail")]
    # Contrôle : les deux sources ne publient pas les mêmes niveaux de poste ; on compare à niveau égal.
    resp = sal[sal["niveau"] == "responsable"]
    ra, rf = (resp.loc[resp["source"] == s_, "salaire_min_annuel"] for s_ in ("Adzuna", "France Travail"))
    rc = welch(ra, rf)
    mix = sal.groupby("source")["niveau"].apply(lambda s_: (s_ == "responsable").mean() * 100)
    md += ["", f"**Contrôle à niveau égal.** Les postes de responsable font {n(mix['Adzuna'])} % des salaires "
           f"Adzuna, {n(mix['France Travail'])} % de ceux de France Travail. Entre responsables seulement "
           f"({n(len(ra))} Adzuna, {n(len(rf))} France Travail) : médianes {n(ra.median())} € et {n(rf.median())} €. "
           + ligne_welch(rc, "Adzuna", "France Travail")]
    md += interpretation(1)

    # H2 — débutant accepté selon le niveau (France Travail : seule source qui donne l'expérience)
    e = ft[ft["niveau"].isin(["assistant", "charge", "responsable"]) & (ft["experience"].fillna("") != "")]
    tab = pd.crosstab(e["niveau"].map({"assistant": "Assistant(e)", "charge": "Chargé(e)", "responsable": "Responsable"}),
                      e["experience"] == "Débutant accepté").reindex(["Assistant(e)", "Chargé(e)", "Responsable"])
    tab.columns = ["Expérience demandée", "Débutant accepté"]
    r = khi2(tab)
    fig, ax = plt.subplots(figsize=(9, 3.4))
    fig.subplots_adjust(left=0.25, bottom=0.27, top=0.88)
    barres_pct(ax, tab, "H2 — Part des offres qui acceptent un débutant, par niveau")
    part = tab["Débutant accepté"] / tab.sum(axis=1) * 100
    lect = " ; ".join(f"{i} : {n(v)} %" for i, v in part.items()) + f" (France Travail, {n(tab.values.sum())} offres)."
    g = sauver(fig, "h2_debutant_niveau.png", lect, source)
    synthese.append(["H2", "χ²", p_txt(r["p"]), f"V = {n(r['v'], 2)}", "rejetée" if r["p"] < SEUIL else "non rejetée"])
    md += ["", "### H2 — Les postes moins élevés acceptent-ils plus souvent un débutant ?", "",
           "H0 : accepter un débutant ne dépend pas du niveau du poste. H1 : il en dépend.", "",
           "France Travail seul (la seule source qui donne l'expérience demandée) ; niveau déduit de l'intitulé.", "",
           tableau_md(tab.reset_index().rename(columns={"index": "Niveau", tab.index.name or "niveau": "Niveau"})), "",
           f"![H2]({g})", "", f"*Lecture : {lect}*", "", ligne_khi2(r)]
    md += interpretation(2)

    # H3 — expérience -> salaire (France Travail)
    x = sal[(sal["source"] == "France Travail") & sal["experience_ans"].notna()]
    reg = stats.linregress(x["experience_ans"], x["salaire_min_annuel"])
    tc = stats.t.ppf(0.975, len(x) - 2)
    ic = (reg.slope - tc * reg.stderr, reg.slope + tc * reg.stderr)
    fig, ax = plt.subplots(figsize=(9, 4))
    fig.subplots_adjust(bottom=0.25, top=0.9)
    ax.scatter(x["experience_ans"], x["salaire_min_annuel"], color=BLEU, alpha=0.6, s=22)
    xs = np.linspace(0, x["experience_ans"].max(), 50)
    ax.plot(xs, reg.intercept + reg.slope * xs, color=ORANGE, lw=2)
    ax.set_xlabel("expérience demandée (années)")
    ax.set_ylabel("salaire minimum (€ brut / an)")
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title(f"H3 — Expérience demandée et salaire affiché (n = {len(x)})")
    lect = (f"chaque année d'expérience demandée va avec {n(reg.slope)} € de plus par an "
            f"(IC 95 % : {n(ic[0])} à {n(ic[1])} €) ; R² = {n(reg.rvalue ** 2, 2)}.")
    g = sauver(fig, "h3_experience_salaire.png", lect, source)
    synthese.append(["H3", "régression", p_txt(reg.pvalue), f"r = {n(reg.rvalue, 2)}", "rejetée" if reg.pvalue < SEUIL else "non rejetée"])
    md += ["", "### H3 — Plus d'expérience demandée, plus de salaire ?", "",
           "H0 : la pente est nulle (l'expérience ne dit rien du salaire). H1 : elle ne l'est pas.", "",
           f"France Travail, emplois salariés avec un salaire et une durée d'expérience : {n(len(x))} offres.", "",
           f"![H3]({g})", "", f"*Lecture : {lect}*", "",
           f"Salaire ≈ {n(reg.intercept)} + {n(reg.slope)} × années ; pente {p_txt(reg.pvalue)} ; "
           f"r de Pearson = {n(reg.rvalue, 2)} (effet {taille(reg.rvalue, (0.1, 0.3, 0.5))}) ; "
           f"Spearman, en contrôle : ρ = {n(stats.spearmanr(x['experience_ans'], x['salaire_min_annuel']).statistic, 2)}. "
           + verdict(reg.pvalue)
           + " Une corrélation n'est pas une causalité : le niveau du poste joue sur les deux."]
    md += interpretation(3)

    # H4 à H7 : mots cités dans l'annonce. France Travail donne la description entière ; Adzuna, un extrait.

    def h_salaire(k, mot, nom, question, offres_sal, perimetre, fichier, controle=None):
        """Welch : salaire des offres qui citent le mot contre les autres, avec un contrôle facultatif."""
        oui = offres_sal.loc[cite(offres_sal, mot), "salaire_min_annuel"]
        non = offres_sal.loc[~cite(offres_sal, mot), "salaire_min_annuel"]
        r = welch(oui, non)
        lect = (f"médiane {n(oui.median())} € pour les {n(len(oui))} offres qui citent « {nom} », "
                f"{n(non.median())} € pour les {n(len(non))} autres.")
        g = boites({f"Sans « {nom} »": non, f"Cite « {nom} »": oui}, f"H{k} — Salaire affiché selon « {nom} »",
                   fichier, lect, source)
        synthese.append([f"H{k}", "Welch", p_txt(r["p"]), f"d = {n(r['d'], 2)}", "rejetée" if r["p"] < SEUIL else "non rejetée"])
        bloc = ["", f"### H{k} — {question}", "",
                f"H0 : le salaire moyen affiché est le même, que l'offre cite « {nom} » ou non. H1 : il diffère.", "",
                f"Périmètre : emplois salariés, sans doublon, avec un salaire exploitable — {perimetre}.", "",
                f"![H{k}]({g})", "", f"*Lecture : {lect}*", "", ligne_welch(r, nom, "autres")]
        if controle is not None:
            c_oui = controle.loc[cite(controle, mot), "salaire_min_annuel"]
            c_non = controle.loc[~cite(controle, mot), "salaire_min_annuel"]
            bloc += ["", f"**Contrôle, France Travail seul** (description complète) : {n(len(c_oui))} offres contre "
                     f"{n(len(c_non))}, médianes {n(c_oui.median())} € et {n(c_non.median())} €. "
                     + ligne_welch(welch(c_oui, c_non), nom, "autres")]
        return bloc

    # H4 — télétravail et IA citée (France Travail : seule source qui dit si le télétravail est possible)
    tele = ft["teletravail"].fillna(False).astype(bool).map({False: "Sans télétravail", True: "Télétravail possible"})
    tab = pd.crosstab(tele, cite(ft, "IA générative")).reindex(
        index=["Sans télétravail", "Télétravail possible"], columns=[False, True], fill_value=0)
    tab.columns = ["Sans « IA »", "Cite « IA »"]
    r = khi2(tab)
    # Un effectif théorique < 5 : le CM 2 dit le χ² fragile ; le test exact de Fisher ne suppose rien.
    fisher_or, fisher_p = stats.fisher_exact(tab.values)
    fig, ax = plt.subplots(figsize=(9, 3))
    fig.subplots_adjust(left=0.3, bottom=0.3, top=0.86)
    barres_pct(ax, tab, "H4 — Part des offres qui citent « IA », selon le télétravail")
    part = tab.iloc[:, 1] / tab.sum(axis=1) * 100
    lect = " ; ".join(f"{i} : {n(v)} %" for i, v in part.items()) + f" (France Travail, {n(tab.values.sum())} offres)."
    g = sauver(fig, "h4_ia_teletravail.png", lect, source)
    synthese.append(["H4", "χ² et Fisher", f"{p_txt(r['p'])} ; Fisher {p_txt(fisher_p)}", f"V = {n(r['v'], 2)}",
                     "rejetée" if max(r["p"], fisher_p) < SEUIL else "non rejetée"])
    md += ["", "### H4 — Les offres qui permettent le télétravail citent-elles plus souvent l'IA ?", "",
           "H0 : citer « IA » ne dépend pas de la possibilité de télétravail. H1 : il en dépend.", "",
           "France Travail seul : c'est la seule source qui dit si le télétravail est possible, et la seule "
           "dont la description est complète. On parle d'offres, pas d'entreprises.", "",
           tableau_md(tab.reset_index().rename(columns={tab.index.name or "index": "Offre"})), "",
           f"![H4]({g})", "", f"*Lecture : {lect}*", "", ligne_khi2(r), "",
           f"Test exact de Fisher, qui ne demande pas 5 effectifs théoriques par case : {p_txt(fisher_p)} "
           f"(rapport des cotes = {n(fisher_or, 2)}). " + verdict(fisher_p)
           + f" Le résultat repose sur {n(tab.iloc[1, 1])} offres seulement.", "",
           "Mots repérés : « IA », « intelligence artificielle », « ChatGPT », « IA générative », « GenAI », « LLM ». "
           "Un mot n'est pas un sens : « IA » peut désigner un outil à maîtriser ou un secteur."]
    md += interpretation(4)
    md += h4_toutes(source)
    md += interpretation("4b")
    md += h_salaire(5, "International", "international",
                    "Les offres à dimension internationale affichent-elles un salaire plus élevé ?",
                    sal, "France Travail et Adzuna (Welcome to the Jungle n'affiche pas de salaire)",
                    "h5_international_salaire.png", controle=sal[sal["source"] == "France Travail"])
    md += ["", "Mots repérés : « international(e)(s) », « internationaux », « export », « EMEA », « worldwide ». "
           "Chez Adzuna, ils ne sont cherchés que dans l'intitulé et un extrait de la description : "
           "une offre internationale peut y passer inaperçue."]
    md += interpretation(5)

    # H6 — anglais demandé (proxy d'une entreprise étrangère) et international
    tab = pd.crosstab(cite(ft, "International").map({False: "Pas international", True: "International"}),
                      cite(ft, "Anglais")).reindex(index=["Pas international", "International"], columns=[False, True], fill_value=0)
    tab.columns = ["Sans anglais", "Anglais demandé"]
    r = khi2(tab)
    fig, ax = plt.subplots(figsize=(9, 3))
    fig.subplots_adjust(left=0.3, bottom=0.3, top=0.86)
    barres_pct(ax, tab, "H6 — Part des offres qui demandent l'anglais")
    part = tab.iloc[:, 1] / tab.sum(axis=1) * 100
    lect = " ; ".join(f"{i} : {n(v)} %" for i, v in part.items()) + f" (France Travail, {n(tab.values.sum())} offres)."
    g = sauver(fig, "h6_anglais_international.png", lect, source)
    synthese.append(["H6", "χ²", p_txt(r["p"]), f"V = {n(r['v'], 2)}", "rejetée" if r["p"] < SEUIL else "non rejetée"])
    md += ["", "### H6 — L'anglais demandé, signe d'une entreprise tournée vers l'étranger ?", "",
           "Aucune source ne dit si l'entreprise est étrangère : l'anglais demandé sert ici d'indice, pas de preuve. "
           "H0 : demander l'anglais ne dépend pas de la dimension internationale du poste. H1 : il en dépend.", "",
           tableau_md(tab.reset_index().rename(columns={tab.index.name or "index": "Poste"})), "",
           f"![H6]({g})", "", f"*Lecture : {lect}*", "", ligne_khi2(r)]
    md += interpretation(6)
    md += h_salaire(7, "Anglais", "anglais", "L'anglais demandé va-t-il avec un salaire plus élevé ?",
                    sal[sal["source"] == "France Travail"],
                    "France Travail seul (l'extrait de description d'Adzuna ne laisse jamais voir l'anglais)",
                    "h7_anglais_salaire.png")
    md += interpretation(7)

    tete = ["## 4. Les hypothèses à l'épreuve des données", "",
            f"Base figée : {dates}. Seuil : 5 %. Tailles d'effet lues avec les seuils de Cohen (1988) du CM 2 "
            "(d : 0,2 / 0,5 / 0,8 ; V et r : 0,1 / 0,3 / 0,5).", "",
            tableau_md(pd.DataFrame(synthese, columns=["Hypothèse", "Test", "p", "Effet", "H0"])), ""]
    (ICI / "4_resultats.md").write_text("\n".join(tete + md) + "\n", encoding="utf-8")
    print("Écrit : rendu/4_resultats.md")
    for s in synthese:
        print("  ", " | ".join(s))


if __name__ == "__main__":
    main()
