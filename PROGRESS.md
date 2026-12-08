# Avancement

Dernière mise à jour : 2026-12-08.

## Fait
- **Phase 0** : `PROPOSITION.md` validée (API, banc moteur, licences, schéma, classification, LLM).
- **P0** (ce commit) :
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

## Reste à faire
- **P1** :
  - statistiques (sections 1 à 8, n affiché, garde-fous) ;
  - leçons (Wilson, n minimum, écart minimum) ;
  - Réessayer avec indices progressifs, exploration libre avec évaluation en direct ;
  - explication Claude facultative (`/api/explain`, validation, repli sur le gabarit, cache, coût affiché) ;
  - export et import JSON.
- **P2** :
  - entraînement par répétition espacée ;
  - comparaison étiquetée avec la précision Chess.com ;
  - PWA et mode hors ligne.
- **Clôture** :
  - rapport de performance ;
  - « Limites connues » ;
  - liste de vérification finale ;
  - revue CodeRabbit ;
  - déploiement Vercel en preview.

## Vérifications
- `npm test` : 7 fichiers, 44 tests réussis.
- `npm run build` : OK, et `check-bundle` ne trouve aucune clé dans `dist/`.
- Bout en bout dans Chrome, sur une vraie partie de joueur_test : analyse, revue, flèches, menace, réfutation,
  clavier, balayage sur mobile (390 px), thème clair.
