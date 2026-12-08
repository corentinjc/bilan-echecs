# Avancement

Dernière mise à jour : 2026-12-08.

## Fait
- **Phase 0** : `PROPOSITION.md` validée (API, banc moteur, licences, schéma, classification, LLM).
- **P0** :
  - synchronisation des archives avec cache par mois, réessais sur 429 ;
  - liste filtrable et triable ;
  - analyse dans un Worker (Stockfish 19 `lite-single`, MultiPV 3) avec progression et temps restant ;
  - file d'analyse par lot qui reprend après un rechargement ;
  - classification, précision et phases ;
  - écran de revue : échiquier, barre d'évaluation, graphique, liste des coups, navigation au clavier et par
    balayage ;
  - explications par gabarits (pourquoi, meilleur coup, menace, réfutation) ;
  - signalement des analyses faites avec d'anciens réglages ;
  - documentation : `docs/CLASSIFICATION.md`, `README.md`, `CLAUDE.md`.
- **P1** :
  - statistiques (`#/stats`) : sections 1 à 8, effectif n affiché partout, filtres ;
  - leçons : intervalle de Wilson, n minimum et écart minimum réglables ;
  - « Réessayer » avec indices progressifs et jugement aux seuils de la classification ; exploration libre avec
    évaluation en direct ;
  - explication Claude facultative : fonction `api/explain.ts` (entrée Zod, sortie structurée, rejet de tout coup,
    case ou pièce absents des faits), revérification côté client, repli sur le gabarit, cache par (FEN, coup),
    coût affiché par partie ;
  - export et import JSON (validation Zod, fusion sans effacement) ;
  - Réglages : seuils des enseignements, option Claude, sauvegarde ;
  - un lien `?coup=` vers la même partie déplace désormais la position.
- **P2** (ce commit) :
  - entraînement (`#/entrainement`) : mes erreurs, occasions manquées et gaffes des parties analysées, servies
    par répétition espacée (SM-2 simplifié : 1 jour, 3 jours, puis × facilité ; échec : retour dans 10 minutes),
    essai jugé comme « Réessayer », positions récurrentes comptées sur plusieurs parties ;
  - comparaison étiquetée avec la précision Chess.com dans les statistiques (n affiché, autre méthode) ;
  - points attendus selon le classement : aucune source publiée réutilisable, point d'extension documenté dans
    `docs/CLASSIFICATION.md` ;
  - PWA (vite-plugin-pwa, MIT) : installation, précache de l'application, du moteur et des pièces, `/api` exclu ;
  - Review et Entraînement chargés à la demande (chunk principal : 628 → 505 ko) ;
  - `vercel.json` : cache long sur `/assets` et `/engine`, `application/wasm`, CSP et en-têtes de sécurité.

## Reste à faire
- **Clôture** :
  - liste de vérification finale ;
  - revue CodeRabbit ;
  - déploiement Vercel en preview.

## Vérifications
- `npm test` : 12 fichiers, 85 tests réussis.
- `npm run build` : OK, et `check-bundle` ne trouve aucune clé dans `dist/`.
- Chrome, sur les parties de joueur_test : statistiques, Réessayer, exploration, Réglages (validation des seuils),
  option Claude sans serveur (note « le serveur a répondu 404 », gabarit conservé).
- Chrome, P2 : entraînement (coup faux → « Manqué », retour à +10 min ; bon coup → « Réussi » ; « Voir la
  solution » ; échiquier orienté côté Noirs) ; hors ligne sur `vite preview` serveur arrêté : page, chunk
  Entraînement et WASM (`application/wasm`) servis par le service worker, `/api` non mis en cache.
