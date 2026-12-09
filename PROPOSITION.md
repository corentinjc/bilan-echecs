# Bilan de partie — Proposition (Phase 0)

Étude préalable, sans code applicatif. Tout ce qui suit a été mesuré ou lu à la source le 2026-12-08 sur le compte
`joueur_test`. Les scripts de mesure (Node et navigateur) sont restés hors du dépôt, dans un répertoire de travail
temporaire ; je peux les verser dans `scripts/bench/` si tu veux pouvoir rejouer les mesures.

**En une phrase** : tout est faisable côté client, sans serveur de calcul. Je recommande Stockfish *lite* mono-thread,
à profondeur fixe. Par défaut, profondeur 14 : ≈ 25 s pour une partie de 40 coups sur ordinateur, en navigateur.
Deux variantes : « rapide » (profondeur 12, ≈ 5,5 s) pour l'analyse en lot, et « approfondi » (profondeur 16,
≈ 84 s). Le multi-thread et le réseau complet sont écartés, chiffres à l'appui (§ 2). La mesure sur téléphone
reste à faire.

---

## 1. L'API publique Chess.com, telle qu'observée

Source de la doc : <https://www.chess.com/news/view/published-data-api> (mise à jour du 22 avril 2026) (accès série illimité, 429
possible en parallèle, `User-Agent` avec contact demandé, rafraîchissement des données toutes les 12 à 24 h).

### Volume et contenu pour `joueur_test`
| Mesure | Valeur observée |
|---|---|
| Archives mensuelles | 19 (2023-01 → 2026-12) |
| Parties | 1 827, toutes `rules: "chess"`, position initiale standard |
| `time_class` | bullet 962 · blitz 549 · rapid 316 |
| `time_control` | `60` ×931 · `180` ×409 · `600` ×309 · `300` ×140 · `60+1` ×31 · `3600` ×5 · `1800` ×2 |
| Classées | 1 820 classées, 7 non classées |
| Mes résultats | win 926 · checkmated 367 · timeout 350 · resigned 54 · abandoned 51 · stalemate 30 · timevsinsufficient 24 · insufficient 12 · repetition 11 · agreed 1 · aborted 1 |
| Demi-coups par partie | min 2 · médiane 57 · p90 95 · max 188 |
| Mois le plus lourd | 2026-11 : 622 parties, 2 Mo de JSON |
| `accuracies` (précision Chess.com) | présentes dans **168 parties seulement** |

**Champs présents** sur chaque partie : `url`, `pgn`, `time_control`, `end_time` (epoch s), `rated`, `tcn`, `uuid`,
`initial_setup`, `fen`, `time_class`, `rules`, `eco` (c'est une **URL** Chess.com d'ouverture, pas un code), et
`white`/`black` = `{rating, result, @id, username, uuid}`. Le champ `accuracies` = `{white, black}` est optionnel.
Le code ECO lui-même figure dans les en-têtes du PGN (`[ECO "B12"]`), à côté de `UTCDate`, `UTCTime`, `StartTime`,
`EndTime`, `Termination` et `Link`.

**Pendules** : `[%clk …]` est présent dans **100 %** des PGN (1 827/1 827), après chaque demi-coup, sous les formes
`H:MM:SS.s` (`0:00:59.6`) et `H:MM:SS` (sans décimale). Le schéma Zod acceptera les deux.

### Comportement HTTP et CORS
- `access-control-allow-origin: *`. Un `GET` simple depuis une autre origine fonctionne dans un vrai navigateur
  (testé depuis `localhost`).
- Le préflight `OPTIONS` renvoie **403**. Tout en-tête personnalisé déclenche un préflight et casse la requête, y
  compris `If-None-Match`. Depuis le navigateur, on ne peut donc envoyer **ni `User-Agent` ni `If-None-Match`**.
- `ETag` faible présent, et `If-None-Match` renvoie bien 304 côté serveur (testé en curl). Mais l'ETag **n'est pas
  exposé** au JavaScript (pas d'`access-control-expose-headers`).
- `Last-Modified` est inutilisable : il vaut l'heure de la requête.
- `cache-control: max-age=60` sur la liste des archives et `max-age=5` sur un mois.
- Cloudflare devant l'API : une requête sans `User-Agent` prend un **403** (challenge). Les réponses posent un cookie
  `__cf_bm`.
- Débit : 19 requêtes séquentielles espacées de 0,4–0,6 s → 19 × 200, aucun 429.

### Décision : appel direct depuis le navigateur, sans proxy
1. L'appel direct marche, mesure à l'appui. Il ne coûte rien et part de l'IP de l'utilisateur, alors que les IP de
   datacenter (Vercel) risquent davantage le challenge Cloudflare.
2. L'ETag ne sert à rien si le cache est bien fait : un mois révolu est immuable, donc il est stocké définitivement
   dans IndexedDB et n'est plus jamais redemandé. Seuls la liste des archives et le mois courant sont refetchés, au
   pire 2 Mo.
3. Le `User-Agent` demandé par Chess.com n'est pas réglable depuis un navigateur : c'est une limite assumée et
   documentée dans le README.

Politique de débit : requêtes strictement séquentielles. Sur 429, attente de `Retry-After` si présent, sinon recul
exponentiel (2 s, 4 s, 8 s… plafond 60 s, 5 tentatives), puis erreur affichée avec un bouton « Reprendre ».
**Repli prévu, non activé** : une fonction `/api/chesscom` (pose un `User-Agent` avec contact, cache `s-maxage`).
Elle ne s'active que si l'appel direct se met à échouer, et je vérifierai une fois déployée qu'elle n'est pas
challengée (voir ambiguïté A1).

### Règle de traitement des parties particulières (appliquée partout)
| Cas | Liste | Statistiques « toutes parties » | Analyse moteur / lot |
|---|---|---|---|
| `rules ≠ "chess"` (aucune observée) | listée, badge « variante » | exclue | non analysée |
| `aborted` (1 observée, 18 demi-coups) | listée, grisée | exclue | exclue du lot, analyse manuelle possible |
| 0 demi-coup (aucune observée) | listée | exclue | « non analysable » |
| non classée (7) | listée | incluse, filtre « classées / non classées » | normale |
| `abandoned` (51) | listée | défaite par abandon de connexion, motif propre | normale |

---

## 2. Benchmark Stockfish WASM

### Moteurs (paquet npm `stockfish` 19.0.1, GPL-3.0)
| Build | Fichiers | Isolation cross-origin |
|---|---|---|
| `lite-single` (réseau NNUE réduit, 1 thread) | 1,85 Mo | non requise |
| `lite` (multi-thread) | 1,7 Mo | **COOP/COEP requis** (SharedArrayBuffer) |
| `single` (réseau complet, 1 thread) | **≈ 99 Mo** | non requise |
| full multi-thread | ≈ 99 Mo | requis |
| `asm` (sans WASM) | 3 Mo | non requise, très lent |

### Protocole
Parties de `joueur_test` :
- **P1** rapid, 80 demi-coups (= une partie de 40 coups) : <https://www.chess.com/game/live/exemple-02> ;
- **P2** blitz, 118 demi-coups : <https://www.chess.com/game/live/exemple-11> ;
- **P3** bullet, 57 demi-coups : <https://www.chess.com/game/live/exemple-03>.

Ces trois parties ont depuis été remplacées dans `scripts/bench/games.json` par trois parties de la base ouverte
Lichess (CC0, novembre 2026) de même cadence et de même longueur (P2 : 120 demi-coups), choisies par
`scripts/bench/pick.mjs`. Les mesures ci-dessous restent celles des parties d’origine.

Chaque position (81, 119 et 58) est analysée en `MultiPV 3`, `Hash 64`, `go depth N`, sans `ucinewgame` entre les
positions (comme dans l'application). Machine : MacBook Pro M3 Pro (12 cœurs), Node v25.8.2, Chrome 158.

> Piège de mesure rencontré : un onglet piloté par l'extension de débogage de Chrome exécute le WASM **8 fois plus
> lentement** (profondeur 12 : 44,7 s au lieu de 5,5 s), car le débogueur attaché fait basculer V8 en code de
> débogage. Les chiffres navigateur ci-dessous viennent d'un onglet normal, qui écrit ses résultats dans un fichier.

### Ordinateur — Node (référence), `lite-single`
| Profondeur | P1 rapid | P2 blitz | P3 bullet | P1 : ms/position (max) |
|---|---|---|---|---|
| 10 | 1,7 s | 2,2 s | 0,7 s | — |
| 12 | 5,2 s | 6,2 s | 2,8 s | — |
| 14 | 23,8 s | 23,0 s | 23,8 s | 293 ms |
| 16 | 75,1 s | 61,1 s | 59,4 s | 927 ms (max 9 027 ms) |
| 18 | 119,8 s | — | — | 1 479 ms (max 11 957 ms) |

Réseau complet (`single`) sur P1 : d14 = 23,0 s, d16 = 65,5 s. C'est la même durée à profondeur égale pour un
réseau plus fort, mais **99 Mo à télécharger** (≈ 20 s en 40 Mbit/s, bien plus sur réseau mobile) et à stocker.
Sur les 16 positions de test, il classe comme `lite` à d16, sauf un cas limite (§ 5). **Écarté comme défaut** ;
option P2 possible (« moteur complet, téléchargement de 99 Mo »).

Multi-thread sous Node : les builds multi-thread quittent silencieusement (code 0, aucune sortie). Ils ne sont
mesurables qu'en navigateur, d'où le tableau suivant.

### Ordinateur — Chrome 158, onglet isolé (`crossOriginIsolated: true`)
P1 (rapid, 81 positions), `MultiPV 3`, `Hash 64`. « Retard » est le retard maximal du fil principal, mesuré par un
minuteur de 50 ms pendant l'analyse.

| Build | Threads | Profondeur | Total | ms/position | Pire position | Retard UI |
|---|---|---|---|---|---|---|
| `lite-single` | 1 | 12 | **5,5 s** | 68 | 355 ms | 1 ms |
| `lite` (MT) | 1 | 12 | 5,6 s | 69 | 341 ms | 2 ms |
| `lite` (MT) | 2 | 12 | 7,6 s | 94 | 670 ms | 2 ms |
| `lite` (MT) | 4 | 12 | 16,9 s | 209 | 4 432 ms | 2 ms |
| `lite-single` | 1 | 14 | **24,9 s** | 308 | 2 066 ms | 2 ms |
| `lite` (MT) | 4 | 14 | 60,0 s | 741 | 10 314 ms | 2 ms |
| `lite` (MT) | 8 | 14 | > 600 s, interrompu | — | — | — |
| `lite-single` | 1 | 16 | **84,0 s** | 1 038 | 10 293 ms | 2 ms |

Constats :
1. **Le navigateur va aussi vite que Node** en mono-thread : 5,5 s contre 5,2 s à d12, et 84 s contre 75 s à d16.
2. **Le multi-thread est contre-productif** : plus on ajoute de threads, plus c'est lent. À profondeur fixe, les
   threads auxiliaires de Stockfish (Lazy SMP) explorent en parallèle et gonflent l'arbre sans faire atteindre la
   profondeur plus tôt, et MultiPV 3 aggrave l'effet. Le multi-thread n'aurait de sens qu'en analyse *à temps fixe*,
   ce qui rendrait les résultats non reproductibles d'une machine à l'autre (le cache « mêmes réglages → pas de
   recalcul » perdrait son sens).
3. **L'interface ne bloque jamais**, avec un retard du fil principal ≤ 2 ms dans tous les cas : le Worker fait son
   travail.
4. Le coût d'une position est très inégal : la pire position de P1 coûte 10 s à d16, contre 1 s en moyenne. La
   barre de progression comptera donc les positions, et l'estimation du temps restant s'appuiera sur la vitesse
   mesurée.

### Téléphone de milieu de gamme
**Pas encore mesuré** : il faut un téléphone réel, et je n'en ai pas sous la main. Je n'avance aucun chiffre
extrapolé. Le banc est prêt : sur le même Wi-Fi que l'ordinateur, ouvrir `http://<IP-locale-de-l'ordinateur>:8765/?tel`. La page
lance `lite-single` à d12, d14 et d16 sur P1 et renvoie les résultats, avec le modèle du navigateur. Le test est
mono-thread uniquement, car une adresse IP locale en HTTP n'est pas un contexte sécurisé : pas de
`SharedArrayBuffer`, donc pas de multi-thread possible. C'est sans conséquence, puisque le multi-thread est écarté.
Ce que les chiffres décideront : si d12 dépasse ≈ 20 s sur téléphone, le mode « rapide » passera à d10 sur mobile
(détection par `navigator.hardwareConcurrency` et par une mini-mesure de 3 positions au premier lancement).

### Réglage par défaut proposé
Moteur `lite-single`, `MultiPV 3`, `Hash 64`, profondeur fixe : les résultats sont reproductibles et mis en cache
par (partie, moteur, profondeur). Trois réglages, d'après les mesures ci-dessus et le § 5 (« Qualité selon la
profondeur ») :

| Réglage | Profondeur | Ordinateur (P1, 40 coups) | Usage |
|---|---|---|---|
| Rapide | 12 | ≈ 5,5 s | Analyse en lot de l'historique, statistiques |
| **Standard (défaut)** | 14 | ≈ 25 s | Bilan d'une partie |
| Approfondi | 16 | ≈ 84 s | À la demande, sur une partie |

Ordre de grandeur pour tout l'historique en « rapide » : ≈ 2 h en tâche de fond. C'est une estimation, pas une
mesure : 1 827 parties × ≈ 60 positions × 68 ms. Le traitement reprend là où il s'était arrêté, grâce à la file
d'attente en IndexedDB. Les profondeurs du téléphone seront ajustées dès qu'on aura sa mesure.

---

## 3. Bibliothèques et licences

Licences vérifiées sur npm, GitHub ou le fichier LICENSE de chaque projet.

| Rôle | Choix | Version | Licence |
|---|---|---|---|
| Build | Vite | 8.4.2 | MIT |
| UI | React | 19.3.1 | MIT |
| Styles | Tailwind CSS | 4.3.5 | MIT |
| Validation | Zod | 4.6.7 | MIT |
| Règles d'échecs | chess.js | 1.4.0 | BSD-2-Clause |
| Moteur | stockfish.js (Nathan Rugg, `nmrugg/stockfish.js`) | 19.0.1 | **GPL-3.0** |
| Échiquier | react-chessboard | 5.12.4 | MIT |
| Stockage | Dexie | 4.4.7 | Apache-2.0 |
| Graphiques | Recharts | 3.11.3 | MIT |
| Ouvertures | lichess-org/chess-openings (`a.tsv`…`e.tsv`) | 2026-11-20 | **CC0-1.0** |
| Pièces | cburnett (SVG) | — | GPL-2.0-or-later |
| PWA (P2) | vite-plugin-pwa | — | MIT |
| API Claude (option) | @anthropic-ai/sdk | 1.18.0 | Apache-2.0 (corrigé : MIT par erreur dans la première version) |
| Polices | Google Fonts sous OFL | — | SIL OFL 1.1 |

Écartés : **chessground**, GPL-3.0-or-later, compatible mais lié à l'identité Lichess et plus lourd à intégrer dans
React ; les jeux de pièces sous licence NC (non commerciale) ou de statut flou (`alpha`).

**Conséquence de la GPL de Stockfish.** Le site sert le binaire WASM de Stockfish au navigateur, ce qui est une
distribution. Le site et le moteur communiquent par messages UCI dans un Worker, ce qui ressemble à un « agrégat »
de programmes séparés. Mais c'est le bundle du site qui charge et pilote le moteur, et la frontière est discutable.
Le plus simple et le plus sûr :
- **publier le dépôt sous GPL-3.0-or-later**. Toutes les autres dépendances (MIT, BSD-2, Apache-2.0, CC0, OFL,
  GPL-2.0+) sont compatibles avec GPL-3.0 ;
- fournir le code source correspondant : lien vers le dépôt public dans le pied de page, `COPYING`, et page
  « Licences » listant chaque composant avec sa licence et son auteur.

Le dépôt GitHub doit donc être **public** (ou le code fourni sur demande, mais le lien public est le plus simple).

**Formules reprises de Lichess** :
- `scalachess` est sous MIT. Je porte en TypeScript la conversion cp → Win% (`eval.scala`) et le découpage en
  phases (`Divider.scala`), avec attribution.
- `lila` est sous **AGPL-3.0**. La précision vient de `AccuracyPercent.scala` : je réimplémente la **formule**
  (constantes et étapes, documentées), sans copier le code, et je cite la source.

---

## 4. Schéma de données (IndexedDB via Dexie, validé par Zod en entrée)

```ts
// Table games — clé: uuid (Chess.com) ; index: username, endTime, timeClass, eco, analysisStatus
type Game = {
  uuid: string; url: string; username: string;          // propriétaire (pseudo saisi)
  endTime: number; utcStart: string | null;             // epoch s ; "YYYY-MM-DDTHH:MM:SSZ" depuis UTCDate/UTCTime
  rules: 'chess' | string; rated: boolean;
  timeClass: 'bullet' | 'blitz' | 'rapid' | 'daily'; timeControl: string;   // "180", "60+1"
  baseSec: number; incSec: number;                      // dérivés de timeControl
  myColor: 'w' | 'b';
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
  outcome: 'win' | 'draw' | 'loss' | 'aborted';         // de mon point de vue
  endReason: string;                                    // result brut du perdant / des deux (checkmated, timeout…)
  eco: string | null; ecoUrl: string;                   // [ECO] du PGN ; champ eco de l'API
  openingName: string | null;                           // calculé via chess-openings (plus long préfixe)
  pgn: string; sanMoves: string[]; clocksMs: number[];  // une pendule par demi-coup
  plies: number;
  chesscomAccuracy?: { white: number; black: number };  // stockée, jamais affichée comme la nôtre
  analysisStatus: 'none' | 'queued' | 'partial' | 'done' | 'stale';
};

// Table archives — clé: "pseudo/AAAA/MM" ; un mois révolu est 'frozen' et n'est jamais redemandé
type Archive = { key: string; fetchedAt: number; frozen: boolean; gameCount: number };

// Table analyses — clé: [gameUuid, settingsHash] ; settingsHash = hash(moteur, version, profondeur, multipv, config)
type Analysis = {
  gameUuid: string; settingsHash: string; settings: EngineSettings;
  startedAt: number; finishedAt: number | null; nextPly: number;   // reprise après rechargement
  accuracy: { w: number; b: number } | null;
  counts: { w: Record<Category, number>; b: Record<Category, number> };
};

// Table positions — clé: [gameUuid, settingsHash, ply] ; écrite position par position (reprise fine)
type PositionEval = {
  ply: number; fen: string;
  lines: { uci: string[]; cp: number | null; mate: number | null; depth: number }[];   // MultiPV 3, vue du trait
};

// Table moves — clé: [gameUuid, settingsHash, ply] ; dérivée de positions[ply-1] et positions[ply]
type MoveReview = {
  ply: number; color: 'w' | 'b'; san: string; uci: string;
  winBefore: number; winBest: number; winPlayed: number;   // Win% du point de vue du joueur qui joue
  loss: number;                                            // 0..1
  accuracy: number;                                        // précision du coup, 0..100
  category: Category; phase: 'opening' | 'middlegame' | 'endgame';
  clockMs: number | null; timeSpentMs: number | null;
  facts: MoveFacts;
};
type Category = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book'
              | 'inaccuracy' | 'mistake' | 'miss' | 'blunder' | 'forced';

// Faits de la couche 1 — sortie de fonctions pures, testées sur FEN
type MoveFacts = {
  materialDelta: number; materialDeltaPv: number;             // immédiat / au bout de la ligne principale
  hanging: { square: string; piece: string; see: number }[];  // pièces laissées en prise
  missedWinningCapture?: { san: string; gain: number };
  motifs: { kind: 'fork' | 'pin' | 'skewer' | 'discovered' | 'discoveredCheck' | 'overload'
                 | 'backRank'; line: 'best' | 'refutation'; squares: string[]; san: string }[];
  mate?: { kind: 'missed' | 'allowed' | 'delivered'; inMoves: number; line: string[] };
  threatIgnored?: { san: string; winSwing: number };          // calculée sur Erreur/Gaffe (voir O4)
  opening?: { development: number; castled: boolean; samePieceTwice?: string; earlyQueen?: boolean };
  pawnStructure?: { isolated: string[]; doubled: string[]; passedCreated: string[]; passedLost: string[] };
  bestLine: string[]; refutation: string[];                   // SAN
};

// Table explanations — clé: [fen, uci, source] ; source = 'template' | 'llm:<modèle>'
type Explanation = { fen: string; uci: string; source: string; short: string; long: string;
                     costUsd?: number; createdAt: number };

// Table queue — file d'analyse par lot persistante
type QueueItem = { gameUuid: string; settingsHash: string; order: number; state: 'pending' | 'running' | 'paused' | 'done' | 'cancelled' };

// Table settings — clé/valeur (pseudo, mode, profondeur, notation FR/EN, thème, option LLM…)
```

Les **statistiques ne sont pas stockées** : elles sont calculées à la volée (1 827 parties tiennent en mémoire) par des
fonctions pures `(games, analyses, filtres) → {valeur, n, IC Wilson}`. Les seules exceptions sont deux index dérivés
reconstruits après chaque analyse : `problemPositions` (FEN normalisée sans les compteurs de demi-coups → nombre
d'erreurs, liste de parties) et les agrégats par motif.

---

## 5. Spécification de la classification

### Formules (vérifiées à la source)
- **Win%** du point de vue du joueur au trait : `Win% = 50 + 50 × (2 / (1 + exp(−0,00368208 × cp)) − 1)`, cp borné
  à ±1000. Source : `scalachess/core/src/main/scala/eval.scala` (MIT), identique à la formule du prompt.
- **Mat** : pour la *classification*, mat pour soi = 100 %, mat contre soi = 0 %. Pour la *précision*, je suis lila
  (mat → ±1000 cp, Win% ≈ 97,5 / 2,5) afin de rester comparable à Lichess.
- **Perte** = `max(0, Win%(ligne 1) − Win%(coup joué)) / 100`, du point de vue du joueur qui joue.
- **Win% du coup joué** : si le coup figure dans le MultiPV 3, son score. Sinon, l'opposé de l'évaluation de la
  position suivante (déjà calculée, coût nul). Si la partie est finie : 100 (mat donné) ou 50 (nulle). J'ai vérifié
  cette méthode contre une recherche dédiée (`go searchmoves <coup>`, d14) sur 35 imprécisions : 29 restent
  « Imprécision », 4 deviennent « Bon », 2 deviennent « Erreur ». Le bruit est connu et ira dans « Limites connues ».
- **Précision** (lila `AccuracyPercent.scala`, AGPL, formule réimplémentée) :
  - par coup : `clamp(103,1668100711649 × exp(−0,04354415386753951 × ΔWin%) − 3,166924740191411 + 1, 0, 100)` ;
  - par joueur : fenêtres glissantes de taille `clamp((n − 1)/10, 2, 8)` (n = nombre de positions) sur la suite des Win%. Chaque coup est pondéré par
    l'écart-type de sa fenêtre, borné à [0,5 ; 12]. Le résultat est la moyenne de (moyenne pondérée, moyenne
    harmonique).
  - Nommée « Précision », jamais « CAPS ».
- **Phases** (port de `scalachess` `Divider.scala`, MIT) :
  - le *milieu de jeu* commence à la première position où l'une de ces conditions est vraie : tours, dames et pièces
    mineures ≤ 10 ; ou première rangée dégarnie (moins de 4 pièces blanches en 1re rangée ou moins de 4 noires en
    8e) ; ou « mixité » > 150 (score de mélange sur 49 régions 2×2) ;
  - la *finale* commence à la première position où tours, dames et pièces mineures ≤ 6 ;
  - si la finale commence avant le milieu de jeu, celui-ci est supprimé.

### Configuration (un seul objet `CLASSIFICATION_CONFIG`, documenté dans `CLASSIFICATION.md`)
```ts
{ winning: 70, losing: 30,                       // bandes perdante / égale / gagnante, en Win%
  base: { excellent: 0.02, good: 0.05, inaccuracy: 0.10, mistake: 0.20 },  // seuils de perte (Chess.com, art. 8572705)
  bestTieEpsilon: 0.001,
  great: { minGap: 0.15 },                       // écart Win% ligne 1 − ligne 2, sur 0–1
  brilliant: { maxLoss: 0.02, minSacrifice: 2, minWinAfter: 50 },
  miss: { prevCategories: ['mistake', 'blunder'] },
  ratingCurve: null }                            // point d'extension, non implémenté (pas de source publiée)
```
Seuils de base : <https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-and-etc> (Best 0 ; Excellent 0–0,02 ; Good 0,02–0,05 ;
Inaccuracy 0,05–0,10 ; Mistake 0,10–0,20 ; Blunder 0,20–1). Ils sont repris tels quels.

### Règles, par ordre de priorité
1. **Coup forcé** : exactement 1 coup légal. Pas de catégorie ni de pénalité, exclu de la précision.
2. **Théorie** : la suite de coups depuis le début est un préfixe d'une ligne de `chess-openings` (correspondance par
   EPD, pour gérer les transpositions) **et** aucun coup précédent n'a quitté le livre. Le nom et le code ECO sont
   ceux de la plus longue ligne qui correspond.
3. **Occasion manquée** : le coup adverse précédent est Erreur ou Gaffe, Win%(ligne 1) ≥ 70, Win%(joué) < 70, et le
   coup n'est pas le meilleur. Cette catégorie remplace la catégorie de base.
4. **Brillant** : les cinq conditions suivantes à la fois :
   - perte ≤ 0,02 ;
   - vrai sacrifice : le coup perd statiquement au moins 2 points (SEE ≤ −2 sur la case d'arrivée, ou pièce de
     valeur ≥ 3 laissée en prise par le coup, l'échange statique étant calculé par une fonction testée) ;
   - Win%(ligne 2) < 70 (on n'était pas déjà « totalement gagnant » de toute façon) ;
   - Win% après ≥ 50 (pas mal placé après) ;
   - Win% avant < 90.
5. **Très bon** : les trois conditions suivantes à la fois :
   - coup meilleur (ou à égalité avec la ligne 1, perte < 0,001) ;
   - écart (ligne 1 − ligne 2) ≥ 0,15 ;
   - bande(ligne 1) > bande(ligne 2) : c'est le seul coup qui garde ou améliore la bande.

   **Exclusions ajoutées** : les reprises sur la case de la dernière prise adverse, et les captures non sacrificielles
   (SEE ≥ 0). Sans elles, *tous* les « Très bon » trouvés sur mes 3 parties étaient des prises évidentes (Dxg4+,
   Txe1+, Dxa6…), ce qui viderait la catégorie de son sens (objection O3).
6. **Meilleur** : le coup est la ligne 1 du moteur. Un coup à perte < 0,001 mais qui n'est pas la ligne 1 est classé
   **Excellent**.
7. **Catégories de base** selon la perte : < 0,02 Excellent ; < 0,05 Bon ; < 0,10 Imprécision ; < 0,20 Erreur ;
   sinon Gaffe.

Le **mat manqué** n'est pas une catégorie : c'est un fait (`facts.mate.kind = 'missed'`), attaché à la catégorie
calculée (en général Gaffe ou Occasion manquée).

### Positions de test vérifiées au moteur
Deux moteurs : `lite-single` à profondeur 16 (le réglage « approfondi ») et réseau complet à profondeur 20 (référence).
« Perte » est sur 0–1 ; « L1/L2 » sont les Win% des deux meilleures lignes.

| # | Position (avant le coup) | Coup | Attendu | lite d16 | complet d20 | Verdict |
|---|---|---|---|---|---|---|
| T1 | 1.e4 e5 | 2.Cf3 | Théorie (C40 King's Knight Opening, `c.tsv` l. 563) | perte 0, ligne 1 | perte 0 | ✅ livre |
| T2 | 1.d4 e5 2.dxe5 | 2…Dg5 | Gaffe (dame en prise) | perte 0,368 | 0,343 | ✅ Gaffe |
| T3 | 1.d4 e5 2.dxe5 Dg5 | 3.a3 | Occasion manquée (après T2) | L1 96,8 / joué 60,2 | L1 97,9 / joué 62,3 | ✅ Occ. manquée |
| T4 | `7k/8/8/8/8/8/3P1P2/3QK1r1 w - - 0 1` | Re2 | Coup forcé | 1 coup légal | 1 coup légal | ✅ Forcé |
| T5 | `6k1/5ppp/8/8/8/8/1r3PPP/R5K1 w - - 0 1` | h3 | Gaffe + mat en 2 manqué (Ta8+ Tb8 Txb8#) | perte 0,5, #2 | 0,5, #2 | ✅ Gaffe + mat |
| T6 | Piège de Légal : 1.e4 e5 2.Cf3 d6 3.Fc4 Fg4 4.Cc3 g6 | 5.Cxe5 | Brillant | ligne 1 : L1 70,2 / L2 59,9 | L1 72,6 / L2 60,6 | ✅ Brillant (SEE : Cxe5 dxe5 = −2, et Fxd1 laisse la dame) |
| T7 | 1.d4 e5 2.dxe5 Dg5 | 3.Fxg5 | Meilleur (prise simple, pas Très bon) | ligne 1, écart 0,207 | écart 0,187 | ✅ Meilleur (exclusion capture) |
| T8 | Étude de Réti `7K/8/k1P5/7p/8/8/8/8 w - - 0 1` | Rg7 | Très bon (seul coup qui annule) | écart 0,455 | 0,456 | ✅ Très bon |
| R1 | joueur, rapid P1, demi-coup 14 : `r1bq1rk1/ppp2ppp/2nbpn2/3p4/3PP3/2NB1N2/PPPB1PPP/R2QK2R b KQ - 0 7` | 7…Te8 | Gaffe (meilleur : dxe4) | 0,312 | 0,317 | ✅ Gaffe |
| R2 | joueur, blitz P2, demi-coup 9 : `rn1qkbnr/p3pppp/bpp5/3P4/8/3B1Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 5` | 5.c4 | Erreur (meilleur : Fxa6) | 0,122 | 0,127 | ✅ Erreur |
| R3 | joueur, P1, demi-coup 18 : `r1bqr1k1/ppp2ppp/2nb1n2/3p4/3P4/2NBBN2/PPP2PPP/R2QK2R b KQ - 1 9` | 9…Fg4 | Bon | 0,024 | 0,042 | ✅ Bon |
| R4 | joueur, P1, demi-coup 24 : `r2qr1k1/ppp2ppp/3b1n2/3p4/3n4/2NBBP1P/PPP2P2/R2Q1RK1 b - - 1 12` | 12…Cc6 | Imprécision | **0,044 → Bon** | 0,060 → Imprécision | ⚠️ cas limite |
| R5a | adversaire, P1, demi-coup 45 : `1r2r3/p1p3kp/3b4/2p2pP1/8/4B3/PPP2P2/1R3RK1 w - f6 0 23` | 23.f4 | Gaffe | 0,435 | 0,453 | ✅ Gaffe |
| R5 | joueur, P1, demi-coup 46 (après R5a) | 23…h5 | Occasion manquée (meilleur : Txe3) | L1 88,9 / joué 48,3 | idem à ±2 | ✅ Occ. manquée |
| R6a | joueur, blitz P2, demi-coup 31 : `5bn1/Q2rk1pr/4pp2/1P6/7B/3q4/PP3PPP/RN2K1NR w KQ - 1 16` | 16.Da8 | Gaffe (permet un mat en 1) | 0,823 | 0,860 | ✅ Gaffe |
| R6 | adversaire, P2, demi-coup 32 (après R6a) | 16…Dxb5 | Occasion manquée + mat en 1 manqué (Dd1#) | L1 100 / joué 21,3 | idem | ✅ Occ. manquée + mat |

**Bilan** : 15 sur 16 conformes avec les deux moteurs. R4 tombe à 0,044 avec `lite` d16 contre 0,060 avec le réseau
complet, de part et d'autre du seuil de 0,05. C'est le bruit inhérent à une profondeur finie. Je le garde dans la suite
de tests comme **cas limite documenté**, avec tolérance « Bon ou Imprécision », et il ira dans « Limites connues ».
T1 (Théorie) et T6 (Brillant) dépendent de la base d'ouvertures et du SEE : ce seront des tests unitaires dès le P0.
La suite de tests contiendra ces 16 positions (moteur figé sur `lite-single` d16) et des tests purs, sans moteur,
pour chaque règle, à partir de lignes MultiPV synthétiques.

### Qualité selon la profondeur
J'ai classé les 255 coups des 3 parties (P1 à P3) avec `lite-single` à d12, d14 et d16. La référence est le réseau
complet à d18. Ce n'est pas une vérité absolue, seulement le meilleur moteur testé.

| `lite-single` | Même catégorie | À un cran près | Erreurs + gaffes de la référence retrouvées (sur 59) | Fausses alertes | Même meilleur coup | Écart moyen de perte |
|---|---|---|---|---|---|---|
| d12 | 62,7 % | 99,2 % | 50 | 4 | 65,5 % | 0,018 |
| d14 | 72,2 % | 99,2 % | 51 | 2 | 71,4 % | 0,015 |
| d16 | 76,9 % | 99,2 % | 52 | 2 | 75,7 % | 0,013 |

Lecture :
- À toute profondeur, il n'y a que 2 écarts de deux crans ou plus sur 255 coups. Ils surviennent tard dans la partie
  (13 pièces ou moins), quand la profondeur change l'évaluation : par exemple, Rxg4 est noté Erreur à d12 et Bon à d18.
- Les désaccords restants portent surtout sur les frontières Meilleur / Excellent / Bon. Les fautes graves sont
  presque toutes vues dès d12.
- Passer de d12 à d14 apporte le plus gros gain : +10 points d'accord, et deux fois moins de fausses alertes. De
  d14 à d16, le gain n'est que de +5 points, pour un temps multiplié par 3,4.

---

## 6. Couche LLM (option, désactivée par défaut)

> Remplacée le 2026-12-09 à la demande de l'utilisateur : plus de fonction `/api/explain` ni de clé côté site.
> L'utilisateur connecte sa propre clé, chez le fournisseur de son choix, et le navigateur l'appelle directement
> (voir `CLAUDE.md`). Le validateur et le repli sur le gabarit sont conservés.

Tarifs vérifiés le 2026-12-08 sur <https://platform.claude.com/docs/en/about-claude/pricing>, par million de jetons :

| Modèle | Entrée | Sortie | Coût estimé par partie* |
|---|---|---|---|
| `claude-opus-5-5` (défaut proposé) | 4 $ | 20 $ | ≈ 0,09 $ + jetons de réflexion |
| `claude-sonnet-5-5` | 2 $ | 10 $ | ≈ 0,045 $ |
| `claude-haiku-5-5` | 0,10 $ | 0,50 $ (≤ 100 k jetons) | ≈ 0,002 $ |

\* Hypothèse : 10 explications enrichies par partie (les coups clés seulement), ≈ 1 500 jetons d'entrée et ≈ 150 de
sortie chacune. Lecture en cache : 0,20 $/M pour Opus. Lot (Batch) : moitié prix.

Architecture :
- fonction Vercel `/api/explain` en TypeScript, SDK `@anthropic-ai/sdk`. La clé `ANTHROPIC_API_KEY` vit dans les
  variables d'environnement Vercel, jamais dans le bundle (un test du build vérifiera l'absence de `sk-ant`) ;
- entrée stricte, validée par Zod : faits, FEN, lignes moteur en SAN ;
- sortie en JSON structuré (`output_config.format`). Sur Opus 5.5, la réflexion ne se désactive pas : je règle
  `effort: "low"` ;
- validateur : chaque coup SAN, case et pièce cité doit figurer dans les faits ou les lignes. Sinon rejet, et le
  gabarit s'affiche ;
- arrêt `refusal` traité comme un rejet ;
- cache dans IndexedDB par (FEN, coup, modèle) ;
- coût mesuré à partir de `usage` et affiché par partie.

---

## 7. Objections aux décisions par défaut

- **O1 — Moteur (décision 2)** : d'accord avec *lite* mono-thread. Le multi-thread n'apporte rien, voire ralentit,
  à profondeur fixe avec MultiPV 3 (§ 2). Il imposerait en plus COOP/COEP sur tout le site, et toute ressource
  tierce devrait alors envoyer CORP ou CORS. Le réseau complet est écarté pour ses 99 Mo.
- **O2 — Proxy Chess.com (décision 5)** : inutile, l'appel direct fonctionne (§ 1). Seule la fonction LLM est
  nécessaire côté serveur, et seulement si l'option est activée.
- **O3 — « Très bon coup »** : la définition du prompt, appliquée telle quelle, classe « Très bon » presque toutes les
  prises évidentes : sur une prise gagnante, l'écart avec la ligne 2 est mécaniquement grand. J'ajoute les deux
  exclusions du § 5.
- **O4 — « Menace adverse ignorée »** : la détecter demande une recherche de plus par position (trait donné à
  l'adversaire, « coup nul »), soit +30 à +50 % du temps d'analyse. Je propose de la calculer seulement pour les coups
  Erreur, Gaffe et Occasion manquée pendant l'analyse, et à la demande (« Montrer la menace ») pour les autres.
- **O5 — Formule de précision** : le code de lila est AGPL. On réimplémente la formule, on ne recopie pas le code.
- **O6 — Win% du coup joué** : pas de recherche dédiée par coup (`searchmoves`), car elle doublerait le temps. On
  réutilise l'évaluation de la position suivante, comme Lichess. Bruit mesuré : 6 imprécisions sur 35 changent de
  catégorie (§ 5).

Pas d'objection sur la stack (Vite, TS, React, Tailwind, Zod, chess.js), IndexedDB/Dexie, Vercel, le français
(notation R, D, T, F, C traduite depuis la SAN anglaise de chess.js), ni les échecs standard seuls.

---

## 8. Ambiguïtés restantes (défaut proposé / alternative)

| # | Sujet | Défaut proposé | Alternative |
|---|---|---|---|
| A1 | Accès API | Appel direct navigateur + cache IndexedDB | Proxy Vercel systématique (`User-Agent` avec contact, ETag, cache CDN), au risque d'un challenge Cloudflare sur IP de datacenter |
| A2 | Convention de mat | Classification 100/0 ; précision avec mat → ±1000 cp (comme lila) | 100/0 partout (précision légèrement plus sévère sur les mats) |
| A3 | Exclusions « Très bon » | Reprises et captures non sacrificielles exclues | Définition brute du prompt (beaucoup plus de « Très bon ») |
| A4 | Bandes Win% | Gagnant ≥ 70, perdant ≤ 30 | 75 / 25 (moins d'« Occasions manquées ») |
| A5 | Égalités avec la ligne 1 | Ligne 1 = Meilleur ; perte < 0,001 hors ligne 1 = Excellent | Toute perte < 0,001 = Meilleur |
| A6 | Win% du coup joué | Éval de la position suivante | `go searchmoves` dédié (≈ ×2 de temps) |
| A7 | Échiquier | react-chessboard (MIT) | chessground (GPL, Lichess) |
| A8 | Pièces | cburnett (GPL-2.0+) | chessnut (Apache-2.0) ou un jeu MIT (fantasy, spatial, celtic) |
| A9 | Licence du dépôt | GPL-3.0-or-later, dépôt public | Code applicatif MIT + Stockfish chargé depuis un CDN tiers (montage juridiquement plus fragile) |
| A10 | Modèle LLM | `claude-opus-5-5`, `effort: "low"` | `claude-haiku-5-5` (≈ 40 fois moins cher, suffisant pour reformuler des faits) |
| A11 | Parties particulières | Règle du § 1 | Inclure les non-classées seulement sur demande |
| A12 | Modes d'analyse | Voir § 2 « Réglage par défaut » | Un seul mode, profondeur réglable |
| A13 | Menace ignorée | Calculée sur Erreur/Gaffe/Occasion manquée + à la demande | Sur tous les coups (+30 à 50 % de temps) |
| A14 | Graphiques | Recharts | uPlot (plus léger, moins de composants prêts) |

---

## 9. Suite après validation

P0, puis P1, puis P2, avec un commit par incrément. `CLAUDE.md` et `PROGRESS.md` seront tenus à jour, et
`CLASSIFICATION.md`, le `README.md`, le rapport de performance et les « Limites connues » livrés comme demandé.
**J'attends ta validation (ou tes corrections sur A1–A14) avant d'écrire la moindre ligne de code applicatif.**
