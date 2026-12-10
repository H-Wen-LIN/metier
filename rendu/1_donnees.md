# Le marché du responsable marketing (M1705)

*Dossier de groupe — Analyse de données, M1 Marketing, IAE Clermont Auvergne. Données figées au 09/12/2026.*

## 1. Les données et la méthode

### D'où viennent les offres

| Source | Comment | Date | Offres M1705 | Sans doublon |
|---|---|---|---|---|
| France Travail | API Offres d'emploi v2, une requête par code ROME, relue chaque matin | 09/12/2026 | 214 | 209 |
| Adzuna | API officielle d'Adzuna, recherche par mots de l'intitulé ; salaires affichés par l'annonce (aucun salaire estimé par Adzuna) | 04/11/2026 | 321 | 285 |
| Welcome to the Jungle | pas d'API : sitemaps publics du site (la liste des adresses d'offres, dont on tire intitulé, entreprise et ville) ; aucune page d'offre lue | 04/11/2026 | 50 | 44 |
| **Total** | | | **585** | **538** |

Aucune des trois sources n'est obtenue en lisant les pages d'offre : France Travail et Adzuna par leur API officielle, Welcome to the Jungle par les sitemaps que le site publie lui-même pour les moteurs de recherche (il refuse la lecture automatique de ses pages, et nous ne la faisons pas).

La collecte suit 23 métiers du marketing et du digital. Une Action GitHub interroge France Travail chaque matin depuis le 22/09/2026, garde chaque version de chaque annonce (`data/brut/`), puis refait le résumé (`data/resume.json`) que lisent toutes les pages du site. Ce dossier ne travaille que sur le code **M1705 Responsable marketing**.

### Ce que chaque source permet de mesurer

Les trois sources ne donnent pas les mêmes champs. **L'expérience, la formation et le télétravail ne viennent que de France Travail** ; Welcome to the Jungle n'affiche aucun salaire ; Adzuna ne donne qu'un extrait de description (environ 500 caractères) quand France Travail donne l'annonce entière. Chaque analyse dit donc sur quelle source elle porte : un champ absent d'une source n'est pas un champ que l'employeur a laissé vide. La [nature de chaque variable](#fiche-variables) décide du résumé et du graphique permis.

### Le nettoyage, en quatre règles

1. **Doublons** : même intitulé, même entreprise, même lieu dans une source, ou même intitulé et même entreprise sur deux sources ; on garde l'annonce la plus récente (585 → 538). On compte des offres, pas des postes. Voir [ce qui manque ou trompe dans la base](#fiche-desordre).
2. **Salaires** : ramenés en brut annuel (mensuel × 12, horaire × 1 607 h) ; on garde le bas de la fourchette ; hors de 4 000 à 250 000 € par an, la saisie est écartée ; un montant « mensuel » de plus de 10 000 € est un salaire annuel saisi dans la mauvaise case, et il est écarté. Chez Adzuna, la période n'est pas donnée : elle est déduite du montant. Voir [la distribution des salaires](#fiche-salaire).
3. **Expérience** : « 1 An(s) », « 24 Mois »… recodés en années, variable ordinale. Voir [l'expérience demandée](#fiche-experience).
4. **Mots cités** (IA, anglais, international) : repérés dans l'intitulé et la description, sur France Travail seul pour les comparer à texte complet.

![Du fichier brut aux salaires analysés](../td1/graphiques/01_trace.png)

*Lecture : 585 offres au départ, 538 sans les doublons, 533 emplois salariés, 215 avec un salaire exploitable : chaque test sur le salaire porte sur 215 offres au plus, pas sur 585.*

Aucune ligne n'est effacée : `td1/base.csv` garde tout et marque les lignes écartées ([le détail de la trace](#fiche-trace)). Tout se refait avec `python td1/preparer.py`, `python td1/decrire.py` et `python rendu/tester.py`.

### Le marché M1705 en bref

*Survolez ou cliquez un lien souligné : la fiche s'ouvre, avec son tableau, son graphique et sa lecture.*

- **Où** : Paris concentre 20 % des offres et les dix premiers [départements](#fiche-departement) plus de la moitié ; le Puy-de-Dôme n'en compte qu'une.
- **Quel contrat** : 40 % des offres sont en CDI, 65 % de celles qui précisent leur [contrat](#fiche-contrat).
- **Quelle expérience** : la moitié des offres demandent moins de deux ans d'[expérience](#fiche-experience) ; 66 acceptent un débutant.
- **Quel diplôme** : neuf offres sur dix ne disent rien de la [formation](#fiche-formation) attendue.
- **Quel salaire** : la moitié des 215 offres qui l'affichent proposent moins de 40 000 € brut par an ; la [distribution](#fiche-salaire) s'étire vers le haut, d'où la médiane plutôt que la moyenne ; [en classes](#fiche-classes), 27 % tombent entre 30 000 et 40 000 €.
- **Quand** : les [dates de publication](#fiche-dates) montrent un marché qui se renouvelle vite (62 offres publiées la seule semaine du 30/11).
