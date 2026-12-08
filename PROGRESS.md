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
- **P1** (ce commit) :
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

## Reste à faire
- **P2** :
  - entraînement par répétition espacée ;
  - comparaison étiquetée avec la précision Chess.com ;
  - PWA et mode hors ligne.
- **Clôture** :
  - découpage du bundle, `vercel.json` (cache, `application/wasm`, en-têtes de sécurité) ;
  - liste de vérification finale ;
  - revue CodeRabbit ;
  - déploiement Vercel en preview.

## Vérifications
- `npm test` : 11 fichiers, 78 tests réussis.
- `npm run build` : OK, et `check-bundle` ne trouve aucune clé dans `dist/`.
- Chrome, sur les parties de joueur_test : statistiques, Réessayer, exploration, Réglages (validation des seuils),
  option Claude sans serveur (note « le serveur a répondu 404 », gabarit conservé).
