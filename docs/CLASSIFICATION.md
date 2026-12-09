# Classification des coups, précision et faits

Ce document décrit chaque formule, seuil et règle appliqués par `src/lib/analysis/`, avec sa source. Tous les
seuils vivent dans un seul objet, `CLASSIFICATION_CONFIG` (`src/lib/analysis/classify.ts`). Son champ `version`
entre dans l'empreinte des réglages d'analyse (`settingsHash`) : le modifier signale toutes les analyses
existantes comme « faites avec d'anciens réglages », sans les effacer.

## 1. Probabilité de gain (Win%)

`Win% = 50 + 50 × (2 / (1 + exp(−0,00368208 × cp)) − 1)`, avec cp borné à ±1000 et exprimé du point de vue du
camp concerné.

- Source : `scalachess`, `core/src/main/scala/eval.scala` (licence MIT), fonction `toWinPercent`.
- Code : `winPctFromCp` dans `src/lib/analysis/winpct.ts`.
- Cette pente (0,00368208) sert à la classification et à l'affichage. La précision (§ 4) utilise la même forme avec
  une pente calibrée plus faible, `accuracy.winK` = 0,0015.

Les mats sont traités selon deux conventions :

| Usage | Mat pour soi | Mat contre soi | Raison |
|---|---|---|---|
| Classification | 100 | 0 | Rater un mat forcé doit coûter le maximum. |
| Précision | Win%(+1000 cp) ≈ 81,8 | Win%(−1000 cp) ≈ 18,2 | Mat → ±1000 cp (convention de lila), avec la pente `accuracy.winK`. |

### Point d'extension : points attendus selon le classement (non implémenté)

La courbe ci-dessus ne dépend pas du classement des joueurs. Une courbe qui en dépendrait (un même avantage vaut
plus de points attendus entre joueurs forts) n'est pas implémentée : aucune source publiée, avec ses coefficients et
une licence réutilisable, n'a été trouvée. Rien n'est extrapolé.

Pour l'ajouter le jour où une telle source existe :
1. écrire `winPctFromCpAndRating(cp, rating)` à côté de `winPctFromCp` dans `src/lib/analysis/winpct.ts`, avec la
   source citée en commentaire et des tests sur des valeurs publiées ;
2. la faire appeler par `winPctForClassification` (et, si voulu, `winPctForAccuracy`) en passant le classement du
   joueur au trait, disponible dans `Game.white.rating` et `Game.black.rating` ;
3. incrémenter `CLASSIFICATION_CONFIG.version` : les analyses existantes seront signalées « anciens réglages » ;
4. relancer `npm run test:engine` et mettre à jour cette section.

## 2. Perte d'un coup

`perte = max(0, Win%(ligne 1) − Win%(coup joué)) / 100`, sur 0–1, du point de vue du joueur qui joue.

Le Win% du coup joué est obtenu ainsi, dans cet ordre :

1. Si le coup figure parmi les 3 lignes du MultiPV, on prend son score.
2. Sinon, on prend l'opposé de la ligne 1 de la position suivante, qui est déjà calculée.
3. Si la partie est finie : 100 pour un mat donné, 50 pour une nulle.

Le cas 2 compare deux recherches distinctes, d'où un peu de bruit. Je l'ai mesuré contre une recherche dédiée
(`go searchmoves`, d14) sur 35 imprécisions : 29 restent « Imprécision », 4 deviennent « Bon » et 2 deviennent
« Erreur » (voir « Limites connues » dans le README).

## 3. Catégories, par ordre de priorité

La première règle vérifiée l'emporte (`classify` dans `src/lib/analysis/classify.ts`).

| # | Catégorie | Condition | Seuil (`CLASSIFICATION_CONFIG`) |
|---|---|---|---|
| 1 | **Coup forcé** | Exactement un coup légal. Le coup est exclu de la précision et ne reçoit pas d'icône de catégorie. | — |
| 2 | **Théorique** | La position après le coup est dans `lichess-org/chess-openings` (correspondance par EPD, donc les transpositions sont gérées), et aucun coup précédent n'a quitté le livre. | — |
| 3 | **Manqué** | Le coup adverse précédent est une Erreur ou une Gaffe, Win%(ligne 1) ≥ 70, Win%(joué) < 70, et le coup n'est pas le meilleur. | `miss.prevCategories`, `winning = 70` |
| 4 | **Brillant** | Les cinq conditions à la fois : perte ≤ 0,02 ; sacrifice statique ≥ 2 points (voir § 5) ; Win%(ligne 2) < 70 ; Win% après ≥ 50 ; Win% avant < 90. | `brilliant.maxLoss`, `minSacrifice`, `winning`, `minWinAfter`, `maxWinBefore` |
| 5 | **Excellent** | Coup meilleur (ligne 1, ou perte < 0,001), écart Win%(ligne 1) − Win%(ligne 2) ≥ 0,15, et bande(ligne 1) > bande(ligne 2). Sont exclues les reprises sur la case de la dernière prise adverse et les prises non sacrificielles (SEE ≥ 0). | `great.minGap`, `bestTieEpsilon`, bandes |
| 6 | **Meilleur** | Le coup est la ligne 1 du moteur. | — |
| 7 | **Très bien** | perte < 0,02. Cela inclut un coup à égalité avec la ligne 1 sans en être un. | `base.excellent` |
| 8 | **Bon** | perte < 0,05 | `base.good` |
| 9 | **Imprécision** | perte < 0,10 | `base.inaccuracy` |
| 10 | **Erreur** | perte < 0,20 | `base.mistake` |
| 11 | **Gaffe** | perte ≥ 0,20 | — |

Pour les règles 4 et 5, les **bandes** de Win% sont : perdante ≤ 30 < égale < 70 ≤ gagnante (`losing`, `winning`).

Sources et choix :
- Seuils de base (règles 7 à 11) : article Chess.com « How are moves classified? »,
  <https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-and-etc>
  (Best 0 ; Excellent 0–0,02 ; Good 0,02–0,05 ; Inaccuracy 0,05–0,10 ; Mistake 0,10–0,20 ; Blunder 0,20–1).
  Les valeurs sont reprises telles quelles. Les noms français sont ceux de l'interface française de Chess.com :
  « Excellent » pour son « Great » (!), « Très bien » pour son « Excellent », « Théorique », « Manqué ».
- Règles 3 à 5 : Chess.com n'en publie pas l'algorithme exact. Les conditions ci-dessus sont les miennes ; la
  justification et les mesures sont dans `PROPOSITION.md` § 5 et § 7 (objection O3).
- Sur trois parties, sans les exclusions de la règle 5, tous les « Excellent » trouvés étaient des reprises
  évidentes.

**Mat manqué ou concédé.** Ce n'est pas une catégorie mais un fait (`facts.mate`), affiché avec la catégorie
calculée :
- `missed` : la ligne 1 matait (mat > 0) et, après le coup, l'adversaire n'est plus maté de force ;
- `allowed` : après le coup, l'adversaire a un mat forcé alors que la position n'était pas déjà perdue par mat ;
- `delivered` : le coup donne mat.

**Courbe dépendante du classement.** `ratingCurve: null` est un point d'extension. Je n'ai trouvé aucune source
publiée qui fixe des seuils par niveau, donc rien n'est implémenté (P2 § 16).

## 4. Précision

Code : `src/lib/analysis/accuracy.ts`. Paramètres : `CLASSIFICATION_CONFIG.accuracy` (version 2 de la configuration).

**Formule.** Pour chaque coup non forcé du joueur, ΔWin% = Win% avant − Win% après, de son point de vue, avec la
convention précision du § 1 (pente `winK` = 0,0015, mat → ±1000 cp). La perte retenue est
`min(max(0, ΔWin%), maxLoss)`, avec `maxLoss` = 15.

`Précision = clamp(100 − scale × (moyenne des pertes retenues)^power, 0, 100)`, avec `scale` = 15,2 et `power` = 0,84.

Une partie sans perte vaut 100. Une gaffe isolée coûte au plus 15 points de perte, divisés par le nombre de coups
du joueur. La précision d'un coup (`MoveReview.accuracy`) est la même formule appliquée à sa seule perte. Les coups
forcés sont exclus.

**Origine des paramètres.** Chess.com ne publie pas sa formule. L'API publique fournit en revanche, pour certaines
parties, le champ `accuracies` (précision de chaque camp). Les paramètres ont été ajustés pour s'en approcher :
- échantillon : les 168 parties de joueur_test (bullet, blitz, rapide ; classements 100 à 941, médiane 509) qui ont ce
  champ, soit 336 précisions ;
- moteur : Stockfish 19 `lite-single`, profondeur 14, MultiPV 3 (le mode « standard » du site) ;
- méthode : recherche de `winK` et `maxLoss` sur une grille, puis `scale` et `power` par minimisation de l'écart
  absolu moyen ; validation croisée sur deux moitiés (parties alternées).

| Formule | Écart absolu moyen | Écart en validation croisée | Biais | Écart ≤ 3 points |
|---|---|---|---|---|
| Version 1 : lila (moyenne pondérée + harmonique, pente 0,00368208) | 8,91 | — | +2,47 | 18 % |
| Version 2 : formule ci-dessus | 4,25 | 4,39 | +0,30 | 44 % |

La version 1 effondrait la précision dès qu'un seul coup perdait beaucoup (mat raté en zeitnot, par exemple) : la
moyenne harmonique et la pente forte de Lichess donnent un poids énorme à ce coup. Chess.com est bien plus indulgent.
Une pente plus faible est cohérente avec des points attendus qui dépendent du niveau : entre joueurs de ce
classement, un même avantage se convertit moins souvent.

**Limites.**
- Calibré à la profondeur 14. Sur 83 de ces parties analysées par le moteur complet à la profondeur 16, l'écart
  moyen monte à 4,8 : les profondeurs 12 et 16 du site s'écartent donc un peu plus de Chess.com.
- Calibré sur des joueurs de 100 à 950 environ. Pour des joueurs bien plus forts, la pente devrait être plus forte ;
  rien n'est extrapolé.
- Le chiffre s'appelle « Précision ». Il est calculé par ce site ; ce n'est pas celui de Chess.com, qui reste
  affiché à part et étiqueté comme tel.

## 5. Échange statique (SEE), sacrifice, pièces en prise

Code : `src/lib/analysis/see.ts` et `facts/material.ts`.

Valeurs des pièces : pion 1, cavalier 3, fou 3, tour 5, dame 9, roi ∞ (le roi ne prend que sur une case non
défendue).

- **SEE** : algorithme « swap » classique. La pièce la moins chère prend d'abord, et chaque camp peut s'arrêter.
  Les clouages et les échecs ne sont pas vus.
- **Bilan d'un coup** (`seeMove`) = pièce prise − ce que l'adversaire regagne ensuite sur la case d'arrivée. Un
  bilan négatif signifie que le coup offre du matériel.
- **Pièces en prise** (`hanging`) : les pièces du joueur que l'adversaire peut gagner (SEE > 0) après le coup, et
  qui ne l'étaient pas, ou moins, avant.
  - Si le coup donne échec, seule la pièce jouée est comptée, puisque l'adversaire doit d'abord parer.
- **Sacrifice** = max(−bilan du coup, plus forte pièce laissée en prise). Il entre dans la règle 4 à partir de 2
  points.

## 6. Faits déterministes d'un coup

Les gabarits et l'option LLM n'utilisent que ces faits. Code : `src/lib/analysis/facts/`.

| Fait | Définition |
|---|---|
| `materialDelta` | Bilan matériel immédiat du coup, pour le joueur. |
| `materialDeltaPv` | Bilan matériel au bout de la réfutation (ligne 1 après le coup, 10 demi-coups au plus), mesuré à la **dernière position calme** : celle où le coup suivant de la ligne n'est pas une prise. Une ligne coupée en plein échange compterait sinon une pièce prise sans sa reprise. |
| `bestLine`, `refutation` | Ligne 1 avant le coup et ligne 1 après le coup, en SAN, 10 demi-coups au plus. |
| `hanging`, `sacrifice` | Voir § 5. |
| `missedWinningCapture` | La meilleure prise disponible gagne au moins 2 points (SEE), c'est aussi la ligne 1 du moteur, et le coup joué est autre. |
| `mate` | Voir § 3. |
| `threatIgnored` | La menace (recherche « coup nul », MultiPV 1, dans la position avant le coup) est exactement le premier coup de la réfutation, et la perte ≥ 0,05. |
| `motifs` | Motifs tactiques réalisés dans les 3 premiers coups du camp concerné, sur la meilleure ligne (si le coup n'est pas le meilleur) et sur la réfutation : fourchette, clouage, enfilade, attaque ou échec à la découverte, surcharge, mat du couloir. Détection statique, voir la liste ci-dessous. |
| `pawnStructure` | Pions doublés, isolés ou passés créés ou supprimés par le coup (comparaison colonne par colonne). |
| `opening` | En phase d'ouverture, et seulement sur les 30 premiers demi-coups : développement (pièces mineures sorties), roque fait ou non, même pièce jouée deux fois sans prise avant 4 pièces développées, sortie de dame dans les 16 premiers demi-coups avec moins de 2 pièces mineures développées. |

**Détecteurs de motifs** (`facts/motifs.ts`) :
- *Fourchette* : la pièce qui vient de jouer, elle-même hors de prise (SEE), attaque au moins deux cibles autres
  que des pions. Une cible est le roi, une pièce de valeur supérieure à celle de l'attaquant, ou une pièce non
  défendue.
- *Clouage, enfilade* : sur la ligne d'une pièce longue, une pièce adverse est suivie d'une pièce plus précieuse
  qu'elle et que l'attaquant (clouage), ou d'une pièce moins précieuse d'au moins 3 points qui tombe ensuite
  (enfilade).
- *Découverte* : une pièce longue du joueur voit une nouvelle cible parce que la pièce jouée a quitté sa ligne.
- *Surcharge* : une pièce adverse (hors roi) est la seule à défendre au moins deux pièces attaquées ; le motif
  n'est signalé que s'il n'existait pas avant le coup.
- *Mat du couloir* : roi maté sur sa rangée de départ par une tour ou une dame arrivée sur cette rangée, au moins
  deux cases devant lui occupées par ses propres pièces.

## 7. Phases de jeu

Port de `scalachess` `Divider.scala` (MIT). Code : `src/lib/analysis/divider.ts`.

- **Milieu de jeu** : il commence à la première position où l'une de ces conditions est vraie :
  - pièces lourdes et mineures ≤ 10 ;
  - première rangée dégarnie (moins de 4 pièces) ;
  - score de « mixité » > 150, calculé sur 49 régions 2×2.
- **Finale** : elle commence à la première position où pièces lourdes et mineures ≤ 6.
- Si la finale commence avant le milieu de jeu, celui-ci est supprimé.

## 8. Positions de référence

`tests/engine/positions.test.ts` rejoue 16 positions avec le vrai Stockfish (`lite-single`, profondeur 16) et
vérifie la catégorie attendue. Ce sont les 16 positions de `PROPOSITION.md` § 5 : 8 cas d'école et 8 positions
tirées de mes parties.

- R4 est un cas limite documenté : sa perte est de 0,044 à d16 contre 0,060 avec le réseau complet, de part et
  d'autre du seuil de 0,05. Le test accepte « Bon » ou « Imprécision ».
- Les règles pures sont testées sans moteur, sur des lignes MultiPV synthétiques, dans
  `tests/unit/classify.test.ts`.

Commandes : `npm test` (tests sans moteur) et `npm run test:engine` (positions avec moteur).
