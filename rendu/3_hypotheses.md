## 3. La question et les hypothèses

**Question** : *pour un étudiant qui vise un poste de responsable marketing, qu'est-ce qui fait varier le salaire et l'accès au poste ?*

| | Hypothèse | Variables | Test (CM 2) |
|---|---|---|---|
| [H1](#hyp-1) | [Les salaires affichés sont plus élevés sur Adzuna que sur France Travail](#hyp-1) | salaire × source | t de Welch, d de Cohen |
| [H2](#hyp-2) | [Les postes moins élevés acceptent plus souvent un débutant](#hyp-2) | débutant accepté × niveau | χ², V de Cramér |
| [H3](#hyp-3) | [Plus l'expérience demandée est longue, plus le salaire est élevé](#hyp-3) | salaire × années d'expérience | régression simple, r |
| [H4](#hyp-4) | [Les offres qui permettent le télétravail citent plus souvent l'IA](#hyp-4) | IA citée × télétravail | χ², V de Cramér ; test exact de Fisher |
| [H5](#hyp-5) | [Les offres à dimension internationale affichent un salaire plus élevé](#hyp-5) | salaire × international | t de Welch, d de Cohen |
| [H6](#hyp-6) | [L'anglais demandé va avec la dimension internationale du poste](#hyp-6) | anglais × international | χ², V de Cramér |
| [H7](#hyp-7) | [L'anglais demandé va avec un salaire plus élevé](#hyp-7) | salaire × anglais | t de Welch, d de Cohen |

Chaque test est lu au seuil de 5 %, avec sa taille d'effet ; quand il ne rejette pas H0, on donne sa puissance. Deux idées n'ont pas pu devenir des hypothèses testables : **l'entreprise étrangère** (aucune source ne le dit ; H6 prend l'anglais demandé comme indice) et **le marché visé, pays par pays** (au plus 5 offres par pays).
