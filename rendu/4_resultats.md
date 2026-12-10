## 4. Les hypothèses à l'épreuve des données

Base figée : France Travail au 09/12/2026 ; Adzuna au 04/11/2026 ; Welcome to the Jungle au 04/11/2026. Seuil : 5 %. Tailles d'effet lues avec les seuils de Cohen (1988) du CM 2 (d : 0,2 / 0,5 / 0,8 ; V et r : 0,1 / 0,3 / 0,5).

| Hypothèse | Test | p | Effet | H0 |
|---|---|---|---|---|
| H1 | Welch | p < 0,001 | d = 0,55 | rejetée |
| H2 | χ² | p = 0,030 | V = 0,19 | rejetée |
| H3 | régression | p < 0,001 | r = 0,49 | rejetée |
| H4 | χ² et Fisher | p = 0,002 ; Fisher p = 0,006 | V = 0,21 | rejetée |
| H5 | Welch | p = 0,197 | d = 0,29 | non rejetée |
| H6 | χ² | p < 0,001 | V = 0,36 | rejetée |
| H7 | Welch | p = 0,793 | d = 0,08 | non rejetée |

### H1 — Les salaires affichés sont-ils plus élevés sur Adzuna que sur France Travail ?

H0 : le salaire moyen affiché est le même sur les deux sources. H1 : il diffère.

Emplois salariés, sans doublon, avec un salaire exploitable : 100 offres France Travail, 115 Adzuna. Welcome to the Jungle n'affiche aucun salaire.

![H1](graphiques/h1_salaire_source.png)

*Lecture : médiane 35 000 € sur France Travail, 45 000 € sur Adzuna ; moyennes 36 438 € et 48 224 €.*

Welch : t = 4,25, p < 0,001 ; d de Cohen = 0,55 (effet moyen) ; Mann-Whitney, en contrôle : p < 0,001. **p < 0,05 : on rejette H0.**

**Contrôle à niveau égal.** Les postes de responsable font 99 % des salaires Adzuna, 34 % de ceux de France Travail. Entre responsables seulement (114 Adzuna, 34 France Travail) : médianes 43 528 € et 42 000 €. Welch : t = 1,69, p = 0,093 ; d de Cohen = 0,22 (effet petit) ; Mann-Whitney, en contrôle : p = 0,727. **p ≥ 0,05 : on ne rejette pas H0** (ce qui ne prouve pas l'égalité). Puissance pour l'effet observé : 20 % ; il faudrait environ 339 offres par groupe pour la porter à 80 %.

**Interprétation.** L'écart est réel dans les données (environ 10 000 € de médiane, effet moyen), mais il ne vient pas de la plateforme : il vient de **ce que chaque plateforme publie**. Presque tous les salaires Adzuna (99 %) sont des postes de responsable, contre un tiers à France Travail, qui publie aussi des postes de chargé, moins payés. À niveau égal, l'écart tombe à 1 500 € et n'est plus significatif. Conclusion : **on ne compare pas des sources sans comparer leurs contenus** ; pour un étudiant, Adzuna montre surtout le haut du métier, France Travail son entrée.


### H2 — Les postes moins élevés acceptent-ils plus souvent un débutant ?

H0 : accepter un débutant ne dépend pas du niveau du poste. H1 : il en dépend.

France Travail seul (la seule source qui donne l'expérience demandée) ; niveau déduit de l'intitulé.

| Niveau | Expérience demandée | Débutant accepté |
|---|---|---|
| Assistant(e) | 14 | 15 |
| Chargé(e) | 71 | 25 |
| Responsable | 53 | 22 |

![H2](graphiques/h2_debutant_niveau.png)

*Lecture : Assistant(e) : 52 % ; Chargé(e) : 26 % ; Responsable : 29 % (France Travail, 200 offres).*

χ² = 7,02, 2 ddl, p = 0,030, N = 200 ; V de Cramér = 0,19 (effet petit) ; plus petit effectif théorique : 9,0 (≥ 5 : condition remplie). **p < 0,05 : on rejette H0.**

**Interprétation.** Le lien existe mais il est petit (V = 0,19), et il ne suit pas tout à fait notre hypothèse : ce sont les **assistants** qui acceptent le plus un débutant (environ une offre sur deux) ; chargés et responsables sont au même niveau (un peu plus d'une sur quatre). Que plus d'un quart des postes de « responsable » acceptent un débutant surprend : l'intitulé gonfle parfois le poste. Pour un M1, le message est double : viser d'abord les postes d'assistant, mais ne pas s'interdire de répondre à un poste de « responsable ».


### H3 — Plus d'expérience demandée, plus de salaire ?

H0 : la pente est nulle (l'expérience ne dit rien du salaire). H1 : elle ne l'est pas.

France Travail, emplois salariés avec un salaire et une durée d'expérience : 98 offres.

![H3](graphiques/h3_experience_salaire.png)

*Lecture : chaque année d'expérience demandée va avec 2 198 € de plus par an (IC 95 % : 1 407 à 2 989 €) ; R² = 0,24.*

Salaire ≈ 29 631 + 2 198 × années ; pente p < 0,001 ; r de Pearson = 0,49 (effet moyen) ; Spearman, en contrôle : ρ = 0,50. **p < 0,05 : on rejette H0.** Une corrélation n'est pas une causalité : le niveau du poste joue sur les deux.

**Interprétation.** C'est le résultat le plus net : environ **2 200 € de plus par année d'expérience demandée**, avec un point de départ autour de 29 600 € pour un débutant, et une corrélation moyenne (r = 0,49). L'expérience n'explique pourtant qu'un quart des écarts de salaire (R² = 0,24) : le reste tient à l'entreprise, au lieu, au niveau du poste. Le test ne porte que sur France Travail (98 offres), la seule source qui donne l'[expérience demandée](#fiche-experience).


### H4 — Les offres qui permettent le télétravail citent-elles plus souvent l'IA ?

H0 : citer « IA » ne dépend pas de la possibilité de télétravail. H1 : il en dépend.

France Travail seul : c'est la seule source qui dit si le télétravail est possible, et la seule dont la description est complète. On parle d'offres, pas d'entreprises.

| Offre | Sans « IA » | Cite « IA » |
|---|---|---|
| Sans télétravail | 165 | 20 |
| Télétravail possible | 16 | 8 |

![H4](graphiques/h4_ia_teletravail.png)

*Lecture : Sans télétravail : 11 % ; Télétravail possible : 33 % (France Travail, 209 offres).*

χ² = 9,29, 1 ddl, p = 0,002, N = 209 ; V de Cramér = 0,21 (effet petit) ; plus petit effectif théorique : 3,2 (< 5 : condition non remplie, résultat fragile). **p < 0,05 : on rejette H0.**

Test exact de Fisher, qui ne demande pas 5 effectifs théoriques par case : p = 0,006 (rapport des cotes = 4,12). **p < 0,05 : on rejette H0.** Le résultat repose sur 8 offres seulement.

Mots repérés : « IA », « intelligence artificielle », « ChatGPT », « IA générative », « GenAI », « LLM ». Un mot n'est pas un sens : « IA » peut désigner un outil à maîtriser ou un secteur.

**Interprétation.** Les offres qui permettent le télétravail citent l'IA trois fois plus souvent (33 % contre 11 %), et le lien tient au test exact de Fisher (p = 0,006), qui ne souffre pas des petits effectifs. Une lecture possible : les postes ouverts au télétravail sont plus souvent dans des entreprises numériques, qui attendent aussi des outils d'IA. Mais le résultat repose sur **8 offres seulement**, et il s'agit d'offres, pas d'entreprises : c'est une piste solide à confirmer sur plus de données, pas une loi du marché.


#### Et avec toutes les données ?

Le télétravail n'est renseigné que par France Travail : Adzuna ne le note que quand l'annonce en parle (jamais « non »), Welcome to the Jungle jamais. Plus de données, ici, ce sont donc **les offres France Travail des 23 métiers suivis** (2 720 offres sans doublon au 09/12/2026), au lieu des 209 offres M1705. Même test, mêmes mots.

| Périmètre | Offres | En télétravail | IA citée (sans télétravail) | IA citée (télétravail) | χ² | V | Plus petit effectif théorique |
|---|---|---|---|---|---|---|---|
| M1705 seul | 209 | 24 | 11 % | 33 % | p = 0,002 | 0,21 | 3,2 |
| Cœur marketing (8 métiers) | 1 313 | 118 | 9 % | 23 % | p < 0,001 | 0,13 | 12,4 |
| Digital (9 métiers) | 554 | 87 | 12 % | 25 % | p = 0,002 | 0,13 | 12,6 |
| Frontière (6 métiers) | 853 | 87 | 4 % | 3 % | p = 0,922 | 0,00 | 3,2 |
| Les 23 métiers | 2 720 | 292 | 8 % | 18 % | p < 0,001 | 0,10 | 26,7 |

![H4, toutes les offres](graphiques/h4_toutes_offres.png)

*Lecture : sur les 2 720 offres France Travail des 23 métiers, 18 % des offres en télétravail citent l'IA, contre 8 % des autres.*

χ² = 29,46, 1 ddl, p < 0,001, N = 2 720 ; V de Cramér = 0,10 (effet petit) ; plus petit effectif théorique : 26,7 (≥ 5 : condition remplie). **p < 0,05 : on rejette H0.**

**Ce que change le volume.** Avec 2 720 offres au lieu de 209, la condition du χ² est largement remplie (plus petit effectif théorique : 26,7) et le lien reste net (p < 0,001) : **les offres en télétravail citent environ deux fois plus l'IA (18 % contre 8 %).** Mais l'effet est deux fois plus faible qu'avec M1705 seul (V = 0,10 contre 0,21) : sur 24 offres, l'écart était grossi par le hasard. Le lien tient dans le cœur du marketing et dans le digital (environ 23–25 % contre 9–12 %), et disparaît à la frontière (communication, commerce), où l'IA n'est presque jamais citée. H4 sort donc **confirmée, avec un effet petit** : c'est un trait des métiers du marketing et du digital, pas du seul M1705.


### H5 — Les offres à dimension internationale affichent-elles un salaire plus élevé ?

H0 : le salaire moyen affiché est le même, que l'offre cite « international » ou non. H1 : il diffère.

Périmètre : emplois salariés, sans doublon, avec un salaire exploitable — France Travail et Adzuna (Welcome to the Jungle n'affiche pas de salaire).

![H5](graphiques/h5_international_salaire.png)

*Lecture : médiane 42 055 € pour les 17 offres qui citent « international », 40 000 € pour les 198 autres.*

Welch : t = 1,33, p = 0,197 ; d de Cohen = 0,29 (effet petit) ; Mann-Whitney, en contrôle : p = 0,091. **p ≥ 0,05 : on ne rejette pas H0** (ce qui ne prouve pas l'égalité). Puissance pour l'effet observé : 20 % ; il faudrait environ 194 offres par groupe pour la porter à 80 %.

**Contrôle, France Travail seul** (description complète) : 7 offres contre 93, médianes 40 000 € et 35 000 €. Welch : t = 0,37, p = 0,719 ; d de Cohen = 0,14 (effet négligeable) ; Mann-Whitney, en contrôle : p = 0,750. **p ≥ 0,05 : on ne rejette pas H0** (ce qui ne prouve pas l'égalité). Puissance pour l'effet observé : 6 % ; il faudrait environ 845 offres par groupe pour la porter à 80 %.

Mots repérés : « international(e)(s) », « internationaux », « export », « EMEA », « worldwide ». Chez Adzuna, ils ne sont cherchés que dans l'intitulé et un extrait de la description : une offre internationale peut y passer inaperçue.

**Interprétation.** Les offres internationales affichent un peu plus (médiane 42 055 € contre 40 000 €), mais l'écart est petit (d = 0,29) et non significatif ; sur France Travail seul, il ne reste que 7 offres internationales avec un salaire. La puissance n'est que de 20 % : avec 17 offres, un écart de cette taille avait peu de chances d'apparaître, et il en faudrait environ 194 par groupe. **On ne peut donc pas dire que l'international paie mieux — ni qu'il ne paie pas mieux.** Seul fait solide : environ une offre sur six a une dimension internationale.


### H6 — L'anglais demandé, signe d'une entreprise tournée vers l'étranger ?

Aucune source ne dit si l'entreprise est étrangère : l'anglais demandé sert ici d'indice, pas de preuve. H0 : demander l'anglais ne dépend pas de la dimension internationale du poste. H1 : il en dépend.

| Poste | Sans anglais | Anglais demandé |
|---|---|---|
| Pas international | 154 | 20 |
| International | 18 | 17 |

![H6](graphiques/h6_anglais_international.png)

*Lecture : Pas international : 11 % ; International : 49 % (France Travail, 209 offres).*

χ² = 27,49, 1 ddl, p < 0,001, N = 209 ; V de Cramér = 0,36 (effet moyen) ; plus petit effectif théorique : 6,2 (≥ 5 : condition remplie). **p < 0,05 : on rejette H0.**

**Interprétation.** Le lien est fort et net (V = 0,36, effet moyen) : **la moitié des postes internationaux demandent l'anglais, contre un sur dix des autres.** C'est cohérent, et cela valide l'anglais comme indice d'un poste tourné vers l'étranger — mais pas comme preuve d'une entreprise étrangère. Pour un M1, l'anglais n'est pas demandé partout, mais il devient presque une condition d'entrée sur les postes internationaux.


### H7 — L'anglais demandé va-t-il avec un salaire plus élevé ?

H0 : le salaire moyen affiché est le même, que l'offre cite « anglais » ou non. H1 : il diffère.

Périmètre : emplois salariés, sans doublon, avec un salaire exploitable — France Travail seul (l'extrait de description d'Adzuna ne laisse jamais voir l'anglais).

![H7](graphiques/h7_anglais_salaire.png)

*Lecture : médiane 40 000 € pour les 11 offres qui citent « anglais », 35 000 € pour les 89 autres.*

Welch : t = 0,27, p = 0,793 ; d de Cohen = 0,08 (effet négligeable) ; Mann-Whitney, en contrôle : p = 0,711. **p ≥ 0,05 : on ne rejette pas H0** (ce qui ne prouve pas l'égalité). Puissance pour l'effet observé : 6 % ; il faudrait environ 2 615 offres par groupe pour la porter à 80 %.

**Interprétation.** Les 11 offres qui demandent l'anglais et affichent un salaire ont une médiane de 40 000 €, contre 35 000 € pour les autres ; mais les moyennes sont presque égales (d = 0,08) et le test est très loin du seuil (p = 0,79). Avec une puissance de 6 %, ce test ne pouvait presque rien montrer. **L'anglais ouvre des postes internationaux (H6), mais rien ne dit, dans ces données, qu'il soit mieux payé.**

