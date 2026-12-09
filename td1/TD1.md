# TD 1 — Décrire et montrer : le marché du métier M1705 Responsable marketing

**Données** : France Travail + Adzuna + Welcome to the Jungle ; une requête codeROME par métier, France entière (France Travail) ; fichier consolidé data/sources/ (autres sources) ; offres actives au **09/12/2026**.  
**Périmètre** : M1705 Responsable marketing, France entière.  
**Refaire tous les chiffres** : `python td1/preparer.py` puis `python td1/decrire.py`.

> La base change chaque matin : chaque chiffre ci-dessous vaut pour le 09/12/2026, et il est donné avec son effectif.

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
| Offres actives du périmètre | 215 |  | M1705, offres actives au 2026-12-09 |
| Sans les doublons | 210 | − 5 | même intitulé, même entreprise, même lieu : on garde la plus récente |
| Emplois salariés | 207 | − 3 | franchises, professions libérales et commerciales retirées |
| Avec un salaire exploitable | 100 | − 107 | aucun salaire affiché, ou montant hors de 4 000 à 250 000 € bruts par an (2 saisies invraisemblables) |

Doublons : 4 groupes d'annonces au même intitulé, même entreprise, même lieu, soit 9 offres (tailles de groupe : 2 exemplaires × 3, 3 exemplaires × 1). On compte des offres, pas des postes : dans chaque groupe, on garde la plus récente.

Recodages :

- **salaire** : le libellé texte arrive en trois unités (70 en annuel, 26 en mensuel, 8 en horaire) ; ramené en brut annuel (mensuel × 12, horaire × 1 607 heures), on garde le minimum de la fourchette ; hors de 4 000 à 250 000 € par an, la saisie est jugée fausse et écartée (les plus fréquentes : « Mensuel de 40000.0 Euros à 50000.0 Euros » × 1; « Mensuel de 19000.0 Euros à 22000.0 Euros - De 19000.0 à 22000.0 EUR par an » × 1) ;
- **expérience** : « 1 An(s) », « 6 Mois », « 24 Mois »… recodés en classes d'années dans l'ordre ; « Expérience exigée » sans durée mise à part, en manquant.

![Trace du nettoyage](graphiques/01_trace.png)

*Lecture : l'analyse de salaire porte sur 100 offres, pas sur 215.*

## 3. Variables qualitatives : effectifs et fréquences

Périmètre : les 210 offres actives sans les doublons.

### Niveau de formation demandé (ordinale)

| Formation | Effectif | Pourcentage | % valide |
|---|---|---|---|
| < Bac | 1 | 0,5 % | 5,0 % |
| Bac | 0 | 0,0 % | 0,0 % |
| Bac+2 | 4 | 1,9 % | 20,0 % |
| Bac+3/4 | 6 | 2,9 % | 30,0 % |
| Bac+5 | 9 | 4,3 % | 45,0 % |
| Non renseignée | 190 | 90,5 % | manquant |
| **Total** | 210 | 100 % | 100 % |

![Formation demandée](graphiques/02_formation.png)

*Lecture : 190 offres sur 210 (90 %) ne disent rien du diplôme ; parmi les 20 qui le font, 9 demandent « Bac+5 ».*

### Département

Les offres viennent de 57 départements. Un numéro de département s'écrit en chiffres mais ne se moyenne pas : c'est une variable nominale.

![Départements](graphiques/07_departement.png)

*Lecture : le département 75 compte 42 offres sur 210 (20 %) ; les 10 premiers en regroupent 53 %, le Puy-de-Dôme (63) en compte 1.*

### Type de contrat

| Contrat | Effectif | Fréquence |
|---|---|---|
| CDI | 131 | 62,4 % |
| CDD | 58 | 27,6 % |
| Intérim | 17 | 8,1 % |
| Profession commerciale | 2 | 1,0 % |
| Profession libérale | 1 | 0,5 % |
| CDI intérimaire | 1 | 0,5 % |
| **Total** | 210 | 100 % |

![Type de contrat](graphiques/03_contrat.png)

*Lecture : 131 offres sur 210 sont en CDI (62 %).*

### Expérience demandée (ordinale)

Le pourcentage se calcule sur toutes les offres ; le pourcentage valide, sur les seules 202 offres qui donnent une durée ; le cumulé additionne les classes dans l'ordre.

| Expérience | Effectif | Pourcentage | % valide | % cumulé |
|---|---|---|---|---|
| Débutant accepté | 67 | 31,9 % | 33,2 % | 33,2 % |
| Moins d'un an | 1 | 0,5 % | 0,5 % | 33,7 % |
| 1 an | 34 | 16,2 % | 16,8 % | 50,5 % |
| 2 ans | 28 | 13,3 % | 13,9 % | 64,4 % |
| 3 ans | 32 | 15,2 % | 15,8 % | 80,2 % |
| 4 ans | 5 | 2,4 % | 2,5 % | 82,7 % |
| 5 ans | 27 | 12,9 % | 13,4 % | 96,0 % |
| 6 ans et plus | 8 | 3,8 % | 4,0 % | 100,0 % |
| Exigée, sans durée | 8 | 3,8 % | manquant |  |
| **Total** | 210 | 100 % | 100 % |  |

Classe médiane : **1 an** (l'offre du milieu, parmi celles qui donnent une durée).

![Expérience demandée](graphiques/04_experience.png)

*Lecture : 50,5 % des 202 offres qui donnent une durée demandent moins de deux ans d'expérience ; 67 acceptent un débutant.*

## 4. Variable quantitative : le salaire

Périmètre : les 100 emplois salariés, sans doublon, avec un salaire exploitable. Ce salaire décrit les offres qui l'affichent, pas le marché : 53 % des offres n'en affichent aucun.

| Indicateur | Valeur |
|---|---|
| Effectif | 100 |
| Moyenne | 36 438 € |
| Médiane | 35 000 € |
| Classe modale (tranches de 5 000) | 30 000 à 35 000 € |
| Écart-type | 10 370 € |
| Variance | 108 millions d'« euros au carré » |
| Minimum | 9 600 € |
| 1er quartile | 30 000 € |
| 3e quartile | 42 000 € |
| Maximum | 65 000 € |
| Étendue | 55 400 € |
| Écart interquartile | 12 000 € |
| Asymétrie (skewness) | 0,51 |
| Aplatissement (kurtosis, en excès) | 0,48 |

![Salaire affiché](graphiques/05_salaire.png)

*Lecture : la moitié des 100 offres propose moins de 35 000 € par an ; la moyenne, 36 438 €, est tirée vers le haut par les valeurs extrêmes (asymétrie 0,51).*

Asymétrie 0,51 : la distribution s'étire vers les hauts salaires ; aplatissement 0,48, donné « en excès » (0 pour une loi normale). Quand la distribution n'est pas symétrique, on lit la **médiane** plutôt que la moyenne.

### Mettre le salaire en classes

Aucun découpage n'est neutre : des tranches de même largeur ou des classes de même effectif (quartiles). On garde toujours la variable d'origine.

| Tranches de 10 000 € | Offres |
|---|---|
| Moins de 20 000 | 1 |
| 20 000 à 30 000 | 21 |
| 30 000 à 40 000 | 38 |
| 40 000 à 50 000 | 28 |
| 50 000 et plus | 12 |

| Quartiles | Offres |
|---|---|
| Moins de 30 000 | 22 |
| 30 000 à 35 000 | 22 |
| 35 000 à 42 000 | 29 |
| 42 000 et plus | 27 |

![Salaire en classes](graphiques/06_salaire_classes.png)

*Lecture : en tranches de même largeur, 38 % des offres tombent dans « 30 000 à 40 000 » ; en quartiles, les classes vont de 22 à 29 offres : les salaires égaux à une borne les déséquilibrent.*

## 5. Les dates

![Semaine de publication](graphiques/08_publication.png)

*Lecture : 62 des 210 offres actives ont été publiées la semaine du 30/11 ; 0 datent d'avant juillet.*

![Offres actives jour par jour](graphiques/09_serie.png)

*Lecture : 226 offres actives le 22/09, 215 le 09/12, soit 11 de moins en 78 jours. L'axe ne part pas de zéro : permis sur une courbe.*

## 6. Le désordre de la base

Compté sur les 215 offres actives, doublons compris.

| Problème | Offres | Part |
|---|---|---|
| Aucun salaire exploitable | 113 | 53 % |
| Entreprise non nommée | 50 | 23 % |
| Doublon probable | 9 | 4 % |
| Expérience exigée, sans durée | 9 | 4 % |
| Pas un emploi salarié | 3 | 1 % |
| Aucune position sur la carte | 3 | 1 % |
| Publiée avant juillet | 0 | 0 % |

![Désordre de la base](graphiques/10_desordre.png)

*Lecture : 113 offres sur 215 (53 %) n'ont aucun salaire exploitable : une moyenne décrit les offres qui l'affichent, pas le marché.*

Et la base ne voit que France Travail : les offres publiées seulement ailleurs (APEC, LinkedIn, sites des entreprises) n'y sont pas.
