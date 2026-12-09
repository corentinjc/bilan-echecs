# Bilan de partie

[![Licence : GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg)](LICENSE)
[![CI](https://github.com/corentinjc/bilan-echecs/actions/workflows/ci.yml/badge.svg)](https://github.com/corentinjc/bilan-echecs/actions/workflows/ci.yml)
[![gitleaks](https://github.com/corentinjc/bilan-echecs/actions/workflows/gitleaks.yml/badge.svg)](https://github.com/corentinjc/bilan-echecs/actions/workflows/gitleaks.yml)

[English](README.md) · **Français**

Analyse de vos parties Chess.com directement dans le navigateur, avec Stockfish 19 en WebAssembly. Les données
viennent uniquement de l'API publique de Chess.com : aucun compte ni aucune connexion ne sont nécessaires.

> Site indépendant, non affilié à Chess.com. Données issues de l'API publique de Chess.com.

**Site :** <https://bilan-echecs-nine.vercel.app>. Notation française (R D T F C) par défaut, notation anglaise au
choix dans Réglages.

## Fonctionnalités

- **Bilan de partie** : Stockfish tourne dans un Web Worker, sans serveur. Chaque coup est classé selon des seuils
  documentés, chaque camp reçoit une précision, et la revue passe par les moments clés.
- **Explications** : gabarits construits à partir des faits du moteur (menaces, prises manquées, motifs
  tactiques). Explications par IA facultatives, avec la clé de l'utilisateur chez le fournisseur de son choix ; le
  site ne voit jamais la clé.
- **Statistiques et entraînement** : résultats par ouverture et par cadence, avec l'effectif affiché.
  L'entraînement ressert vos erreurs, manqués et gaffes en répétition espacée.
- **Par niveau** (`#/niveaux`) : statistiques d'ouvertures par tranche de classement, tirées de la base ouverte
  Lichess (CC0). Cette page est présentée comme des données Lichess, jamais Chess.com.
- **Hors ligne** : application installable (PWA) ; les analyses déjà faites restent consultables sans réseau.
- **Données locales** : tout reste dans le navigateur (IndexedDB). L'export JSON sert de sauvegarde.

## Installation et développement

Prérequis : Node 20 ou plus récent.

```sh
npm install
npm run dev          # copie le moteur dans public/engine, puis lance Vite sur http://localhost:5173
npm test             # tests unitaires (sans moteur)
npm run test:engine  # 16 positions de référence classées par le vrai Stockfish (≈ 1 min)
npm run build        # tsc, build Vite, puis vérification qu'aucune clé n'est dans dist/
node scripts/build-elo-openings.mjs 2026-11 800   # régénère public/data/openings-elo.json (curl et zstd requis)
```

La page « Par niveau » lit `public/data/openings-elo.json`. Le script le produit en lisant les premiers Mo
(ici 800) de l'archive mensuelle de la base ouverte Lichess, sans jamais la stocker entière.

## Contribuer

Les contributions sont bienvenues : signalements de bugs, retours sur la classification (avec le lien de la partie
et le coup), traductions et code. Lisez d'abord [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais). Issues et pull
requests peuvent être rédigées en français ou en anglais.

## Configuration

Aucune variable d'environnement n'est nécessaire, ni en développement ni sur Vercel. Le dépôt n'a donc pas de
fichier `.env.example` : rien ne lit `.env`. N'y mettez pas de clé : une variable `VITE_*` finirait dans le
bundle public. `npm run build` vérifie qu'aucune clé n'est dans `dist/` (`scripts/check-bundle.mjs`).

La seule donnée secrète est la clé d'IA, facultative. Chaque utilisateur la saisit dans Réglages ›
« Explications par IA », et elle reste dans son navigateur (voir « Déploiement sur Vercel »).

Recherche de secrets : le workflow `.github/workflows/gitleaks.yml` passe tout l'historique au crible à chaque push
et pull request, en lecture seule. En local, un hook facultatif refuse un commit qui contient un secret (gitleaks
doit être installé) : `git config core.hooksPath scripts/hooks`.

Signaler une faille : voir [SECURITY.md](SECURITY.md).

La documentation se répartit ainsi :
- `PROPOSITION.md` : décisions validées.
- `docs/CLASSIFICATION.md` : formules et seuils.
- `PROGRESS.md` : avancement.

## Déploiement sur Vercel

Le site est statique, construit par Vite dans `dist/`, sans fonction serveur.

```sh
npx vercel            # déploiement de preview
```

- **En-têtes.** Le moteur retenu, `lite-single`, n'utilise pas `SharedArrayBuffer`. Les en-têtes
  `Cross-Origin-Opener-Policy` et `Cross-Origin-Embedder-Policy` ne sont donc **pas** nécessaires. `vercel.json`
  ajoute :
  - un cache long sur les fichiers versionnés (`/assets`, `/engine`) ;
  - `Content-Type: application/wasm` pour le moteur ;
  - quelques en-têtes de sécurité.
- **Explications par IA.** Facultatives, avec la clé de l'utilisateur, chez le fournisseur de son choix
  (Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Groq, Ollama, LM Studio ou tout service compatible OpenAI).
  La clé est saisie dans Réglages et gardée dans `sessionStorage`, ou dans `localStorage` si l'utilisateur coche
  « garder la clé ». Elle n'entre jamais dans la base Dexie, donc jamais dans l'export. La requête part du
  navigateur vers le fournisseur : le site n'a ni clé ni serveur intermédiaire. Pour cela, la CSP autorise
  `connect-src https:` et `http://localhost:*` / `http://127.0.0.1:*` (modèles locaux).

## Licences et attributions

Le code est sous **GPL-3.0-or-later** (voir [LICENSE](LICENSE)), parce que le site distribue Stockfish.

| Composant | Licence | Rôle |
|---|---|---|
| Stockfish 19 (équipe Stockfish), portage `stockfish` npm de Nathan Rugg | GPL-3.0 | Moteur d'analyse |
| Pièces « cburnett », Colin M.L. Burnett | GPL-2.0-or-later | Échiquier |
| lichess-org/chess-openings | CC0-1.0 | Noms d'ouvertures, coups de théorie |
| Base ouverte Lichess (database.lichess.org), parties du 1er novembre 2026 | CC0 | Page « Par niveau » (`public/data/openings-elo.json`) ; parties de test (`tests/fixtures/month.json`, joueurs, classements et dates fictifs) et du banc (`scripts/bench/games.json`) |
| scalachess (Lichess) : Win%, découpage en phases | MIT | Formules portées |
| Précision | — | Formule propre, paramètres ajustés sur les précisions de l'API Chess.com (`docs/CLASSIFICATION.md` § 4) |
| chess.js | BSD-2-Clause | Règles, SAN, FEN |
| Dexie | Apache-2.0 | IndexedDB |
| React, react-chessboard, Recharts, Zod, Vite, Tailwind CSS | MIT | Interface et outillage |
| vite-plugin-pwa, Workbox (Google) | MIT | Service worker : installation et mode hors ligne |
| Nunito, IBM Plex Mono (@fontsource) | OFL-1.1 | Polices |

Les licences ont été vérifiées avec `npm view <paquet> license` le 2026-12-08.

Le seuil des catégories de base vient de l'article d'aide Chess.com 8572705. Seules les valeurs numériques sont
reprises ; aucun élément visuel ou nominal de Chess.com n'est utilisé.

## Performance

Les mesures se font avec le moteur `lite-single` (1 thread, MultiPV 3, Hash 64), en analysant chaque position d'une
partie rapide de 80 demi-coups (une partie du compte de test, remplacée depuis dans le banc par une partie Lichess de
même longueur). Le détail est dans `PROPOSITION.md` § 2.

| Mode | Profondeur | Ordinateur (MacBook Pro M3 Pro, Chrome 158) | Retard max. de l'interface |
|---|---|---|---|
| Rapide | 12 | 5,5 s | 1 ms |
| Standard | 14 | 24,9 s | 2 ms |
| Approfondi | 16 | 84,0 s | 2 ms |

Une partie de 60 coups (120 demi-coups) prend environ 1,5 fois ces durées. L'interface ne bloque pas : tout le
calcul tourne dans un Worker.

**Téléphone : pas mesuré.** Il faut un téléphone réel. Le banc est prêt (`scripts/bench`, `?tel`). Aucun chiffre
n'est extrapolé. Sur un appareil tactile à 8 cœurs ou moins (`pointer: coarse` et `navigator.hardwareConcurrency` ≤ 8),
le mode rapide passe automatiquement à la profondeur 10.

## Limites connues

**Écarts attendus avec Chess.com**
- Les deux sites utilisent des moteurs, des profondeurs et des modèles d'« expected points » différents. Chess.com
  ne publie pas ses règles pour Brillant, Excellent et Manqué : les nôtres sont documentées dans
  `docs/CLASSIFICATION.md`.
- Il faut donc s'attendre à des catégories différentes sur les coups proches d'un seuil.
- La précision est ajustée sur les 336 précisions que l'API Chess.com fournit pour nos parties : à la profondeur 14,
  l'écart moyen est de 4,3 points (44 % des parties à 3 points près). Il est un peu plus grand aux profondeurs 12 et
  16, et pour des joueurs bien plus forts que ceux de l'échantillon (100 à 950).

**Profondeur limitée (12 à 16)**
- Sur les positions très tactiques, un coup peut être mal classé.
- Le Win% du coup joué vient de la position suivante quand le coup n'est pas dans le MultiPV. Mesuré sur 35
  imprécisions, 6 changent de catégorie par rapport à une recherche dédiée.

**Motifs non reconnus**
- Les motifs sont détectés de façon statique (SEE, rayons) sur les 3 premiers coups d'une ligne.
- Ne sont pas reconnus :
  - la déviation, l'attraction, l'interception, le zwischenzug, le blocage ;
  - le pat comme ressource ;
  - les finales théoriques (opposition, Lucena, Philidor) ;
  - les mats autres que le mat du couloir ;
  - les clouages relatifs subtils ;
  - les sacrifices dont le gain arrive après 10 demi-coups.
- La SEE ignore les clouages et les échecs.

**Points attendus selon le classement**
- Win% ne dépend que de l'évaluation, pas du classement des joueurs : aucune source publiée avec des coefficients
  réutilisables n'a été trouvée. Le point d'extension est décrit dans `docs/CLASSIFICATION.md`.

**Hors ligne**
- Une fois le site chargé, il s'installe (PWA) et les analyses déjà faites se consultent sans réseau, moteur
  compris. La synchronisation et les explications par IA (sauf modèle local) demandent une connexion.

**Explications par IA**
- Le texte est rejeté s'il cite un coup, une case ou une pièce absents des faits. En revanche, le
  raisonnement stratégique général n'est pas vérifiable automatiquement : une phrase plausible mais fausse reste
  possible.
- Chaque demande est facturée par le fournisseur sur le compte de l'utilisateur ; le site n'affiche pas ce coût.
- Une clé gardée dans le navigateur reste lisible par une extension ou un script malveillant de ce navigateur :
  une clé dédiée avec un plafond de dépense est conseillée.

**Statistiques avec peu de parties**
- Chaque statistique affiche son effectif n.
- En dessous du seuil minimum (20 par défaut), aucune leçon n'est proposée. Un écart entre deux groupes n'est
  présenté que si l'intervalle de Wilson le soutient.
- Avec quelques dizaines de parties, les pourcentages par ouverture ou par cadence restent très bruités.

**Divers**
- Les variantes (Chess960, etc.) ne sont pas analysées.
- Toutes les données restent dans le navigateur (IndexedDB) : vider les données du site les efface. L'export JSON
  sert de sauvegarde.
