# Bilan de partie — règles du projet

Reprise à froid : lire `PROGRESS.md` (état, prochaine étape), puis `PROPOSITION.md` (décisions validées) et
`docs/CLASSIFICATION.md` (formules et seuils).

## Données et propriété intellectuelle
- Seule source de données : l'API publique Chess.com (`https://api.chess.com/pub/...`). Pas de scraping, pas
  d'endpoint non officiel, aucune connexion au compte Chess.com de l'utilisateur.
- Exception validée par l'utilisateur (2026-12-09) : la page « Par niveau » (`#/niveaux`) lit un fichier statique,
  `public/data/openings-elo.json`, agrégé une fois par `scripts/build-elo-openings.mjs` à partir de la base ouverte
  Lichess (https://database.lichess.org, CC0). Il est toujours présenté comme des données Lichess, jamais Chess.com,
  sans conversion de classement.
- Un mois révolu déjà téléchargé n'est jamais redemandé ; une analyse aux mêmes réglages n'est jamais refaite.
- Apparence inspirée de l'écran « Bilan » de Chess.com (décision de l'utilisateur, 2026-12-09) : palette, mise en
  page, pastilles rondes et police arrondie sont permises. Aucun fichier de Chess.com en revanche : ni logo, ni
  image du coach, ni pièces, ni police « Chess Sans », ni icônes copiées (nos dessins seulement). Jamais
  « Game Review » comme nom d'une fonction ou d'un écran (le nom du projet « Chess Game Review » est permis,
  décision du 2026-12-09), jamais « CAPS ». Ne jamais présenter la précision Chess.com comme la nôtre (toujours
  étiquetée à part).
- Mention visible partout : « Site indépendant, non affilié à Chess.com. Données issues de l'API publique de
  Chess.com. » et attributions de licences (page À propos, README).
- Aucune spéculation : formats, formules et licences sont vérifiés et sourcés (`npm view <paquet> license`).

## Explications par IA (clé de l'utilisateur, décision du 2026-12-09)
- Plus de fonction serveur ni de clé côté site. L'utilisateur connecte sa propre clé (n'importe quel fournisseur,
  `src/lib/explain/providers.ts`) ; le navigateur appelle le fournisseur directement.
- La clé vit dans `sessionStorage` (ou `localStorage` si « garder ») via `src/app/aiConfig.ts` : jamais dans Dexie,
  jamais dans l'export, jamais envoyée au site. `scripts/check-bundle.mjs` vérifie qu'aucune clé n'est dans le bundle.
- Le modèle ne reçoit que les faits, la FEN et les lignes moteur. Toute réponse citant un coup, une case ou une
  pièce absents des données est rejetée et remplacée par le gabarit.

## Classification
- Tous les seuils vivent dans `CLASSIFICATION_CONFIG` (`src/lib/analysis/classify.ts`). Toute modification
  incrémente `version` et met à jour `docs/CLASSIFICATION.md`.

## Interface
- Polices : Nunito (texte et chiffres tabulaires) et IBM Plex Mono (notation, FEN). Interdits : Inter, Roboto, Arial,
  Space Grotesk.
- Couleurs par variables CSS ; thème sombre par défaut, thème clair disponible.
- Contraste AA, navigation complète au clavier, textes alternatifs, icônes dont la forme porte le sens.
- Notation française par défaut (R D T F C).

## Travail
- Fichiers de moins de 500 lignes ; pas de fichier de travail à la racine.
- Avant chaque commit : `npm test`, `npm run build` (inclut `tsc -b` et la vérification du bundle). Les tests
  moteur (`npm run test:engine`) sont à relancer après toute modification de la classification.
- Pas de ligne `Co-Authored-By` dans les commits.
- Un commit par incrément (P0, P1, P2) ; `PROGRESS.md` mis à jour dans le même commit.
- Déploiement : Vercel **preview** uniquement, jamais production sans demande explicite.
