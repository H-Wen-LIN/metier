# Décrire et montrer : le marché du métier M1705 Responsable marketing

**Données** : France Travail au 09/12/2026 ; Adzuna au 04/11/2026 ; Welcome to the Jungle au 04/11/2026.  
**Périmètre** : M1705 Responsable marketing, France entière.  
**Refaire tous les chiffres** : `python td1/preparer.py` puis `python td1/decrire.py`.

> La base change chaque matin : chaque chiffre ci-dessous vaut pour ces dates, et il est donné avec son effectif.

### Les sources

| Source | Date | Offres | Sans doublon | Avec salaire |
|---|---|---|---|---|
| France Travail | 09/12/2026 | 214 | 209 | 100 |
| Adzuna | 04/11/2026 | 321 | 285 | 115 |
| Welcome to the Jungle | 04/11/2026 | 50 | 44 | 0 |

France Travail est relu chaque matin ; Adzuna et Welcome to the Jungle viennent d'un fichier consolidé daté, plus ancien : leurs offres étaient actives à sa date, pas forcément aujourd'hui. Expérience, formation et télétravail ne sont donnés que par France Travail : ils sont décrits sur ses seules offres. Les salaires Adzuna sont ramenés à l'année selon le montant (période déduite, pas lue) ; Welcome to the Jungle n'en donne aucun.

## 1. Les variables et leur nature

La nature de la variable décide du résumé et du graphique autorisés.

| Variable | Nature | Résumé | Graphique | Remarque |
|---|---|---|---|---|
| metier / rome | qualitative nominale | effectifs, fréquences | barres | un code ROME ne se moyenne pas |
| contrat | qualitative nominale | effectifs, fréquences | barres |  |
| salarie, teletravail, doublon | qualitative nominale (binaire) | effectifs, fréquences | barres |  |
| departement | qualitative nominale | effectifs, fréquences | barres | écrit en chiffres, mais pas quantitatif |
| experience | qualitative ordinale | fréquences, % cumulé, médiane | barres dans l'ordre | recodée en classes d'années |
| formation | qualitative ordinale | fréquences, médiane | barres dans l'ordre | Bac < Bac+2 < Bac+3/4 < Bac+5 |
| salaire_min_annuel | quantitative continue | moyenne, médiane, écart-type, quartiles | histogramme, boîte à moustaches | ramené à l'année |
| date_publication | date | effectifs par semaine | courbe |  |
| id, url, intitule, entreprise | identifiants / texte | — | — | ne se résument pas tels quels |

## 2. La trace du nettoyage

Avant le premier graphique : combien de lignes au départ, ce qui est retiré, et pourquoi. Rien n'est effacé de `base.csv` : les lignes retirées sont marquées (colonnes `doublon`, `salarie`).

| Étape | Offres | Retirées | Pourquoi |
|---|---|---|---|
| Offres actives du périmètre | 585 |  | M1705, France Travail au 2026-12-09 ; Adzuna au 2026-11-04 ; Welcome to the Jungle au 2026-11-04 |
| Sans les doublons | 538 | − 47 | même intitulé, même entreprise, même lieu, ou même annonce sur deux sources : on garde la plus récente |
| Emplois salariés | 533 | − 5 | franchises, professions libérales et commerciales retirées |
| Avec un salaire exploitable | 215 | − 318 | aucun salaire affiché, ou montant hors de 4 000 à 250 000 € bruts par an (2 saisies invraisemblables) |

Doublons : 30 groupes d'annonces au même intitulé, même entreprise, même lieu, soit 69 offres (tailles de groupe : 2 exemplaires × 24, 3 exemplaires × 4, 4 exemplaires × 1, 5 exemplaires × 1) ; et 10 offres déjà publiées sur une autre source (même intitulé, même entreprise). On compte des offres, pas des postes : dans chaque groupe, on garde la plus récente.

Recodages :

- **salaire** : le libellé texte arrive en trois unités (177 en annuel, 44 en mensuel, 10 en horaire) ; ramené en brut annuel (mensuel × 12, horaire × 1 607 heures), on garde le minimum de la fourchette ; hors de 4 000 à 250 000 € par an, la saisie est jugée fausse et écartée (les plus fréquentes : « Mensuel de 40000.0 Euros à 50000.0 Euros » × 1; « Mensuel de 19000.0 Euros à 22000.0 Euros - De 19000.0 à 22000.0 EUR par an » × 1) ;
- **expérience** : « 1 An(s) », « 6 Mois », « 24 Mois »… recodés en classes d'années dans l'ordre ; « Expérience exigée » sans durée mise à part, en manquant.

![Trace du nettoyage](graphiques/01_trace.png)

*Lecture : l'analyse de salaire porte sur 215 offres, pas sur 585.*

## 3. Le désordre de la base

Compté sur les 585 offres actives, doublons compris.

| Problème | Offres | Part |
|---|---|---|
| Aucun salaire exploitable | 356 | 61 % |
| Doublon probable | 69 | 12 % |
| Entreprise non nommée | 53 | 9 % |
| Aucune position sur la carte | 39 | 7 % |
| Expérience exigée, sans durée | 9 | 2 % |
| Pas un emploi salarié | 5 | 1 % |
| Publiée avant juillet | 0 | 0 % |

![Désordre de la base](graphiques/10_desordre.png)

*Lecture : 356 offres sur 585 (61 %) n'ont aucun salaire exploitable : une moyenne décrit les offres qui l'affichent, pas le marché.*

Et la base ne voit que trois sources (France Travail, Adzuna, Welcome to the Jungle) : les offres publiées seulement ailleurs (APEC, LinkedIn, sites des entreprises) n'y sont pas.

## 4. Variables qualitatives : effectifs et fréquences

Périmètre : les 538 offres actives sans les doublons.

### Niveau de formation demandé (ordinale)

Sur les 209 offres France Travail sans doublon : les autres sources ne donnent pas ce champ.

| Formation | Effectif | Pourcentage | % valide |
|---|---|---|---|
| < Bac | 1 | 0,5 % | 5,0 % |
| Bac | 0 | 0,0 % | 0,0 % |
| Bac+2 | 4 | 1,9 % | 20,0 % |
| Bac+3/4 | 6 | 2,9 % | 30,0 % |
| Bac+5 | 9 | 4,3 % | 45,0 % |
| Non renseignée | 189 | 90,4 % | manquant |
| **Total** | 209 | 100 % | 100 % |

![Formation demandée](graphiques/02_formation.png)

*Lecture : 189 offres sur 209 (90 %) ne disent rien du diplôme ; parmi les 20 qui le font, 9 demandent « Bac+5 ».*

### Département

Les offres viennent de 73 départements. Un numéro de département s'écrit en chiffres mais ne se moyenne pas : c'est une variable nominale.

![Départements](graphiques/07_departement.png)

*Lecture : le département 75 compte 110 offres sur 538 (20 %) ; les 10 premiers en regroupent 54 %, le Puy-de-Dôme (63) en compte 1.*

### Type de contrat

| Contrat | Effectif | Fréquence |
|---|---|---|
| CDI | 214 | 39,8 % |
| Non précisé | 211 | 39,2 % |
| CDD | 84 | 15,6 % |
| Intérim | 18 | 3,3 % |
| Stage | 5 | 0,9 % |
| Profession libérale | 3 | 0,6 % |
| Profession commerciale | 2 | 0,4 % |
| CDI intérimaire | 1 | 0,2 % |
| **Total** | 538 | 100 % |

![Type de contrat](graphiques/03_contrat.png)

*Lecture : 214 offres sur 538 sont en CDI (40 %), soit 65 % des 327 qui précisent le contrat.*

### Expérience demandée (ordinale)

Sur les 209 offres France Travail sans doublon. Le pourcentage se calcule sur toutes ces offres ; le pourcentage valide, sur les seules 201 offres qui donnent une durée ; le cumulé additionne les classes dans l'ordre.

| Expérience | Effectif | Pourcentage | % valide | % cumulé |
|---|---|---|---|---|
| Débutant accepté | 66 | 31,6 % | 32,8 % | 32,8 % |
| Moins d'un an | 1 | 0,5 % | 0,5 % | 33,3 % |
| 1 an | 34 | 16,3 % | 16,9 % | 50,2 % |
| 2 ans | 28 | 13,4 % | 13,9 % | 64,2 % |
| 3 ans | 32 | 15,3 % | 15,9 % | 80,1 % |
| 4 ans | 5 | 2,4 % | 2,5 % | 82,6 % |
| 5 ans | 27 | 12,9 % | 13,4 % | 96,0 % |
| 6 ans et plus | 8 | 3,8 % | 4,0 % | 100,0 % |
| Exigée, sans durée | 8 | 3,8 % | manquant |  |
| **Total** | 209 | 100 % | 100 % |  |

Classe médiane : **1 an** (l'offre du milieu, parmi celles qui donnent une durée).

![Expérience demandée](graphiques/04_experience.png)

*Lecture : 50,2 % des 201 offres qui donnent une durée demandent moins de deux ans d'expérience ; 66 acceptent un débutant.*

## 5. Variable quantitative : le salaire

Périmètre : les 215 emplois salariés, sans doublon, avec un salaire exploitable. Ce salaire décrit les offres qui l'affichent, pas le marché : 61 % des offres n'en affichent aucun.

| Indicateur | Valeur |
|---|---|
| Effectif | 215 |
| Moyenne | 42 742 € |
| Médiane | 40 000 € |
| Classe modale (tranches de 5 000) | 40 000 à 45 000 € |
| Écart-type | 22 117 € |
| Variance | 489 millions d'« euros au carré » |
| Minimum | 4 800 € |
| 1er quartile | 30 000 € |
| 3e quartile | 50 000 € |
| Maximum | 144 630 € |
| Étendue | 139 830 € |
| Écart interquartile | 20 000 € |
| Asymétrie (skewness) | 1,34 |
| Aplatissement (kurtosis, en excès) | 2,76 |

Par source (les salaires ne se lisent pas de la même façon : libellé France Travail, période déduite chez Adzuna) :

| Source | Offres | Médiane |
|---|---|---|
| Adzuna | 115 | 45 000 € |
| France Travail | 100 | 35 000 € |

![Salaire affiché](graphiques/05_salaire.png)

*Lecture : la moitié des 215 offres propose moins de 40 000 € par an ; la moyenne, 42 742 €, est tirée vers le haut par les valeurs extrêmes (asymétrie 1,34).*

Asymétrie 1,34 : la distribution s'étire vers les hauts salaires ; aplatissement 2,76, donné « en excès » (0 pour une loi normale). Quand la distribution n'est pas symétrique, on lit la **médiane** plutôt que la moyenne.

### Mettre le salaire en classes

Aucun découpage n'est neutre : des tranches de même largeur ou des classes de même effectif (quartiles). On garde toujours la variable d'origine.

| Tranches de 10 000 € | Offres |
|---|---|
| Moins de 20 000 | 16 |
| 20 000 à 30 000 | 27 |
| 30 000 à 40 000 | 58 |
| 40 000 à 50 000 | 58 |
| 50 000 et plus | 56 |

| Quartiles | Offres |
|---|---|
| Moins de 30 000 | 43 |
| 30 000 à 40 000 | 58 |
| 40 000 à 50 000 | 58 |
| 50 000 et plus | 56 |

![Salaire en classes](graphiques/06_salaire_classes.png)

*Lecture : en tranches de même largeur, 27 % des offres tombent dans « 30 000 à 40 000 » ; en quartiles, les classes vont de 43 à 58 offres : les salaires égaux à une borne les déséquilibrent.*

## 6. Les dates

![Semaine de publication](graphiques/08_publication.png)

*Lecture : 62 des 538 offres actives ont été publiées la semaine du 30/11 ; 0 datent d'avant juillet.*

![Offres actives jour par jour](graphiques/09_serie.png)

*Lecture : 226 offres actives le 22/09, 214 le 09/12, soit 12 de moins en 78 jours. L'axe ne part pas de zéro : permis sur une courbe.*
