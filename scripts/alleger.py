"""Petits fichiers d'amorce, lus avant data/resume.json (≈ 1,4 Mo compressé) pour afficher la page tout de suite.

- data/entete.json : date, sources, nombre d'offres et de pays — la ligne d'en-tête de chaque page ;
- data/recentes.json : les 120 offres les plus récentes — la liste de la page Offres, en attendant le reste.
"""
import json, pathlib, re

RACINE = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((RACINE / "data" / "resume.json").read_text(encoding="utf-8"))
O = d["offres"]
pays = lambda o: (re.search(r"\(([^)]+)\)$", o.get("source") or "") or re.search(r"^Adzuna (.+)$", o.get("source") or "") or [None, "France"])[1]
entete = {"date": d["date"], "sources": d.get("sources", []), "versions_conservees": d.get("versions_conservees"),
          "n": len(O), "pays": len({pays(o) for o in O})}
(RACINE / "data" / "entete.json").write_text(json.dumps(entete, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
recentes = sorted((o for o in O if not o.get("doublon")), key=lambda o: o.get("date") or "", reverse=True)[:120]
(RACINE / "data" / "recentes.json").write_text(json.dumps({"date": d["date"], "n": len(O), "offres": recentes}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"entete.json + recentes.json ({len(recentes)} offres)")
