# Avancement

Dernière mise à jour : 2026-12-09.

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
- **P2** :
  - entraînement (`#/entrainement`) : mes erreurs, occasions manquées et gaffes des parties analysées, servies
    par répétition espacée (SM-2 simplifié : 1 jour, 3 jours, puis × facilité ; échec : retour dans 10 minutes),
    essai jugé comme « Réessayer », positions récurrentes comptées sur plusieurs parties ;
  - comparaison étiquetée avec la précision Chess.com dans les statistiques (n affiché, autre méthode) ;
  - points attendus selon le classement : aucune source publiée réutilisable, point d'extension documenté dans
    `docs/CLASSIFICATION.md` ;
  - PWA (vite-plugin-pwa, MIT) : installation, précache de l'application, du moteur et des pièces, `/api` exclu ;
  - Review et Entraînement chargés à la demande (chunk principal : 628 → 505 ko) ;
  - `vercel.json` : cache long sur `/assets` et `/engine`, `application/wasm`, CSP et en-têtes de sécurité.

- **Clôture** :
  - revue de partie (classification, faits, précision) calculée dans un Worker (`review.worker.ts`) : les
    tâches longues de fin d'analyse (240 à 580 ms) disparaissent ;
  - revue CodeRabbit de P0 à P2 : 10 remarques majeures traitées (voir ci-dessous) ;
  - déploiement Vercel en preview.

- **Revue guidée**, fonctions libres de droits, sans rien reprendre de Chess.com (icônes, palette et
  mise en page restent les nôtres) :
  - symboles d'annotation standard des échecs (!! ! ?! ? ??) après le coup dans la liste, les moments clés et le
    titre de l'explication ;
  - récapitulatif en tête à l'ouverture (précision, nombre de coups par catégorie, bouton « Commencer la
    revue ») ;
  - revue pas à pas : barre Précédent / Suivant / Quitter, progression, explication juste en dessous, focus sur
    « Suivant », « Terminer la revue » au dernier coup ; suit le mode « Coups clés » ;
  - moments clés du joueur (gaffes, erreurs, occasions manquées) avec points perdus, accès direct et
    « Réessayer » ;
  - défilement : la liste des coups ne fait défiler que son conteneur ; ouvrir la revue ou « Réessayer » place
    l'échiquier juste sous l'en-tête, y compris sur mobile.

- **Noms des catégories** : mêmes noms que l'interface française de Chess.com, pour comparer les
  décomptes : « Excellent » (!, ex-« Très bon »), « Très bien » (ex-« Excellent »), « Théorique » (ex-« Théorie »),
  « Manqué » (ex-« Occasion manquée », y compris dans les phrases : « Aucune gaffe, erreur ni manqué »). Seuils et règles inchangés (`CLASSIFICATION_CONFIG.version` reste 1).
  Diagnostic d’une partie perdue (2 brillants chez Chess.com, 0 ici) : 29…Dg3+ et 31…h3 sont des
  sacrifices de dame joués à 97,5 % de gain, et la règle publiée par Chess.com exclut les positions déjà
  gagnées ; Chess.com juge « gagné » selon le classement, avec une courbe non publiée. Règle laissée telle quelle.
  Déploiement de production créé par erreur supprimé.

- **Apparence « Bilan »** (à la demande de l'utilisateur, CLAUDE.md mis à jour) :
  - thème sombre brun-gris, accent vert, bouton principal vert en relief (texte blanc sur `#4a8229`, AA) ;
  - police Nunito (OFL-1.1) à la place de Bricolage Grotesque ;
  - menu latéral à icônes colorées (barre horizontale sur mobile) ;
  - pastilles rondes colorées par catégorie, glyphe blanc (!!, !, étoile, pouce, coche, livre, ?!, ?, croix, ??) ;
  - revue : bandeaux des joueurs avec pendule au-dessus et au-dessous de l'échiquier, panneau « Bilan » avec
    phrase de synthèse (`src/lib/explain/summary.ts`), graphique, cases de précision blanche et noire, tableau
    des catégories, grand bouton « Démarrer le bilan » ;
  - aucun fichier de Chess.com : favicon, icônes et avatars (pion cburnett) sont les nôtres.

- **Statistiques en onglets et page « Par niveau »** (commit e47f65c) :
  - `#/stats` (Résumé) : score par cadence et par couleur (Blancs, Noirs, ensemble ; un clic ouvre les parties),
    nombre de coups par catégorie sur les parties analysées, enseignements, courbe de classement ;
  - `#/stats/ouvertures` : explorateur des coups de mes parties par couleur (mini-échiquier, « à travailler »
    aux seuils des Réglages), ouvertures à travailler, résultats par famille et code ECO, erreurs commises dans
    la phase d'ouverture ;
  - `#/stats/details` : tableaux restants (écart de classement, longueur, jour, heure, fins de partie, sections
    analysées) ;
  - `#/niveaux` : ouvertures les plus jouées et résultats (Blancs, nulles, Noirs) par cadence et tranche d'Elo
    Lichess (11 tranches, de < 600 à ≥ 2500), ouvertures et défenses séparées, matrice popularité ou score selon
    la tranche. Source : base ouverte Lichess (CC0), 2 472 816 parties
    du 1er novembre 2026 lues dans les 800 premiers Mo de l'archive ; plus petite case : rapide ≥ 2500
    (735 parties). Exception à la règle « seule source Chess.com » consignée dans `CLAUDE.md`.

- **Sous-onglets des statistiques** (commit b6da73d) : chaque onglet affiche une seule rubrique à la fois, choisie
  dans une rangée de pastilles sous les onglets ; la rubrique vit dans l'URL (`#/stats/<onglet>/<rubrique>`).
  - Résumé : Vue d'ensemble (`#/stats`), Enseignements, Classement ;
  - Ouvertures : Explorateur, À travailler, Par ouverture, Erreurs d'ouverture (choix de couleur commun) ;
  - Détails : Résultats, Fins de partie, Précision, Erreurs, Temps, Conversion.

- **Statistiques en rubriques**, sur le modèle de la page Stats de Chess.com (pages d'aide « What does
  my Stats page show? », « Advanced Stats », « Insights ») : une seule rangée de neuf rubriques en haut de page,
  au-dessus des filtres, URL `#/stats/<rubrique>` ; les anciennes adresses `#/stats/resume/…` et
  `#/stats/details/…` mènent à la rubrique équivalente.
  - Vue d'ensemble : une carte par cadence (classement actuel, variation sur la période, record de la période,
    bilan V/N/D, bouton qui restreint la page à cette cadence), bilan total, coups par catégorie ;
  - Classement : courbe, puis faits marquants de la cadence choisie (meilleur classement, meilleure victoire,
    plus longue série de victoires, classement moyen des adversaires toutes / gagnées / nulles / perdues) ;
  - Ouvertures (quatre vues `#/stats/ouvertures/<vue>`), Tactique (motifs, positions problématiques), Précision
    (précision, erreurs par phase), Fins de partie (fins, conversion), Temps, Résultats (cadence × couleur,
    groupes), Enseignements.
  - Classements : valeurs de fin de partie fournies par l'API publique ; aucune donnée Chess.com supplémentaire.
- **Mobile et écran d'accueil** (ebc2832) : application installée en plein écran (`viewport-fit=cover`,
  `apple-mobile-web-app-capable`, barre d'état `black-translucent`, zones sûres `env(safe-area-inset-*)`),
  icônes PNG 180/192/512 et icône `maskable` (`public/icons/`, dessinées d'après le favicon), `theme-color`
  accordée au thème. Sous 900 px : barre d'onglets en bas (Parties, Stats, Niveaux, Exercices, Réglages ; « À
  propos » par le pied de page), pastille du nombre de parties en file ; liste des parties en cartes sous 720 px ;
  filtres sur deux colonnes, champs en 16 px (pas de zoom iOS). Revue : onglets masqués, lien « ‹ Parties »,
  échiquier bord à bord, commandes de navigation fixées en bas ; en paysage, l'échiquier prend la hauteur.
- **Mobile : largeur de l'écran, application figée** (commit 97716c3) : plus aucun défilement horizontal sous 900 px
  (rubriques et vues des statistiques en pastilles sur plusieurs lignes, en-têtes de tableaux repliés, cases
  du tableau cadence × couleur resserrées ; carte de chaleur « Par niveau » sous 720 px : nom de l'ouverture
  au-dessus d'une rangée de cases, rôles ARIA de tableau explicites). Application figée : `overscroll-behavior:
  none` (pas de rebond), `overflow-x: clip`, `touch-action: pan-x pan-y` et `maximum-scale=1, user-scalable=no`
  (pas de zoom), pincement iOS bloqué (`gesturestart`), ni sélection ni menu d'appui long hors champs, notation
  et textes. Vérifié en WebKit iPhone 15 (393 px) sur les 18 pages : aucun élément ne défile ni ne dépasse.
- **« Par niveau » : défenses à part, tranches basses** (commit 34771b0) : tranches `< 600`, `600–799`, `800–999`
  ajoutées sous 1000 (11 tranches, données régénérées sur le même échantillon de 2 472 816 parties ; plus petites
  cases basses : bullet < 600, 369 parties ; blitz < 600, 1 770 ; rapide < 600, 3 812). Familles et variantes
  rangées en deux tableaux, « Ouvertures » et « Défenses » (nom Lichess contenant « Defense », règle affichée
  sur la page ; le gambit dame refusé reste une ouverture), idem pour la carte de chaleur (12 de chaque) ; le
  script garde 50 familles et 80 variantes par case. Sur mobile, en-têtes de tranche réduits à la borne basse et
  signe % masqués (lus par les lecteurs d'écran).
- **Mat et pat signalés** (commit 5f32d55), à la manière de l'écran de fin de Chess.com (icône dans le coin de la case
  du roi), avec nos propres dessins (`ResultIcon.tsx`) : dès que la position affichée est un mat, couronne verte
  sur le roi gagnant et « # » rouge sur le roi maté ; pat, « ½ » gris sur les deux rois (revue, variantes, bac à
  sable). Au dernier coup de la partie, carte « Échec et mat » (nom du gagnant) ou « Pat » dans le panneau ;
  libellé de l'échiquier complété pour les lecteurs d'écran. Pastilles ramenées dans la case sur la colonne et
  la rangée du bord (plus coupées) ; à gauche si la case porte déjà l'icône du coup. Détection : `boardEnding`
  (`src/lib/chess/ending.ts`, chess.js).
- **« Par niveau » : tri par taux de victoire** (commit 1b1c589) : sélecteur « Trier par » (plus jouées / meilleur taux
  de victoire). Taux = victoires des Blancs pour les ouvertures et les coups, des Noirs pour les défenses (nulles
  non comptées), calculé sur toutes les lignes gardées par le script (50 familles, 80 variantes, 8 premiers coups,
  20 débuts) avant de couper à 20 ou 30 ; lignes de moins de 200 parties en fin de liste, à taux égal la plus
  jouée d'abord (`sortRows`, `src/lib/stats/eloOpenings.ts`). Règle rappelée sous chaque tableau, colonne triée
  signalée par `aria-sort`. Carte de chaleur inchangée.
- **Apparence plus proche des pages de Chess.com**, relevés faits sur les pages publiques
  (archive des parties, statistiques) : sections à fond translucide et coins de 5 px sans ombre, boutons en
  dégradé (vert foncé pour l'action principale, contraste AA du texte blanc), en-têtes de tableau en barre,
  lignes alternées, pendules blanche et sombre, échiquier vert (#ebecd0 / #739552). Titres de page avec icône
  (`PageTitle`). Historique des parties façon archive : icône de cadence (nos dessins, `CadenceIcon.tsx` :
  balle, éclair, chronomètre, soleil), joueurs empilés avec carré de couleur et classement, scores 1 / ½ / 0 et
  pastille carrée (+ − = ×), précision des deux camps (analyse de ce site), coups, date ; même présentation en
  cartes sur mobile. Vue d'ensemble des statistiques : tableau des cadences (icône, classement et variation,
  record, bilan, filtre). Styles ajoutés dans `src/styles-lists.css`. Thèmes sombre et clair et largeur mobile
  vérifiés dans Chrome.
- **Pages simplifiées** : moins de texte partout, explications regroupées dans Réglages › Aide
  (`src/app/pages/settings/Help.tsx`, rubriques repliables : premiers pas, analyse et précision, lecture des
  statistiques avec les seuils réglés, Par niveau, entraînement, option Claude, limites). Statistiques : notes de
  section retirées, pastilles d'effectif courtes, tableau de catégories de la section Précision retiré (doublon de
  l'aperçu). Parties, Par niveau, Entraînement, revue, file d'analyse : intros et statuts raccourcis. À propos :
  mention d'indépendance et licences, méthode et limites déplacées dans l'Aide. Mention Lichess, précision
  Chess.com étiquetée à part et pied de page conservés. Production déployée à la demande de l'utilisateur.
- **Revue, Par niveau et Réglages simplifiés** (be54722) : revue sans note « aucune IA » (note seulement
  quand Claude intervient), Réessayer et ses verdicts en une ligne, exploration sans intro, menace, fin de
  partie et bouton de départ raccourcis. Par niveau : notes du tri par taux et de la carte retirées. Aide :
  rubrique « Revue d'une partie » (flèches, coups clés, point de vue, Réessayer, Explorer, raccourcis) et
  définitions Popularité / Score des Blancs dans « Par niveau ». Production déployée à la demande de
  l'utilisateur.
- **Précision recalibrée sur Chess.com** (`CLASSIFICATION_CONFIG.version` 2, les analyses existantes passent en
  « anciens réglages ») : les 168 parties de joueur_test dont l'API fournit `accuracies` (336 précisions) ont été
  analysées comme sur le site (lite, profondeur 14). L'ancienne formule (lila) s'écartait de 8,9 points en moyenne
  (18 % des parties à 3 points près) : une seule gaffe effondrait la précision. Nouvelle formule :
  `100 − 15,2 × (moyenne des pertes de Win% plafonnées à 15)^0,84`, Win% avec une pente de 0,0015 ; écart moyen
  4,25 (4,39 en validation croisée), biais +0,3, 44 % des parties à 3 points près. Le moteur complet à la
  profondeur 16 ne rapproche pas de Chess.com (écart 4,8 sur 83 parties). Détails : `docs/CLASSIFICATION.md` § 4.
  Classification inchangée.
- **Carte d'explication plus lisible** : « Meilleur coup » joue seulement le coup du moteur à la place du coup de la
  partie (pastille « Meilleur » sur la case, évaluation de la position d'avant), sans dérouler la suite ; un second
  clic revient au coup joué. En tête : pastille, coup, catégorie et évaluation ; puis la phrase courte et un encadré
  « Meilleur coup : Cf3 » avec son évaluation. « Plus de détails » (état mémorisé) déplie les chances de gain et les
  faits, la suite du meilleur coup (« Voir la suite »), la réfutation et la menace.
- **En-tête du bilan** : titre visible (pastille de résultat, « Défaite par mat contre X »), ligne cadence ·
  date · ouverture, retour « ‹ Parties » aussi sur ordinateur, bouton « Chess.com ↗ » ; icônes seules sur mobile.
- **« Meilleur coup » reste affiché** : une fois activé, le mode suit la navigation (flèches, liste, graphique,
  revue pas à pas) et montre le coup du moteur sur chaque coup qui en a un ; « Revenir au coup joué », Échap ou
  « Montrer la menace » le désactivent. Non mémorisé d'une partie à l'autre.
- **Dépôt prêt à publier** : lien vers le code source dans À propos (obligation GPL) ; `overrides` glob 15 pour
  workbox-build (`npm audit` : 0 vulnérabilité) ; historique réécrit (e-mail remplacé par l'alias GitHub noreply,
  pseudo et parties réelles anonymisés : `joueur_test`, `adversaire_N`, liens `exemple-NN`). Aucun secret trouvé.
- **Revue pas à pas sans doublon** : Précédent / Suivant / Quitter remplacent la barre ⏮ ◀ ▶ ⏭ du bas pendant
  la revue, au lieu d'une seconde carte sous l'échiquier.
- **Nouveau logo** : une dame blanche (dessin maison) à boule jaune sur le vert des boutons, bord foncé en
  bas. `public/favicon.svg` et icônes PNG 180/192/512 et maskable (pièce réduite, fond plein).
- **Explications par IA avec la clé de l'utilisateur** (remplace l'option Claude côté serveur) : fonction
  `/api/explain` et dépendance `@anthropic-ai/sdk` supprimées. Réglages › « Explications par IA » : fournisseur
  (Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Groq, Ollama, LM Studio, tout service compatible OpenAI),
  clé, modèle (« Lister les modèles »), « Tester », « Oublier la clé ». La clé reste dans `sessionStorage` (ou
  `localStorage` si « garder »), jamais dans Dexie ni l'export ; le navigateur appelle le fournisseur directement
  (CSP `connect-src https:` + localhost). Sur la revue : « Expliquer avec l'IA » à la demande, ou un lien
  « Connectez votre clé API ». Validateur et repli sur le gabarit inchangés ; seules les réponses acceptées sont
  gardées.
- **Synchronisation automatique à l'ouverture** : dès que le pseudo est connu, le mois en cours est retéléchargé
  (les mois révolus déjà présents ne sont pas redemandés), sans passer par « Synchroniser ». L'état de la
  synchronisation est partagé par toute l'appli : le bouton de l'accueil reprend la synchronisation en cours au lieu
  d'en lancer une seconde.
- **Publication, données personnelles** : `tests/fixtures/month.json` et `scripts/bench/games.json` ne contiennent
  plus aucune partie réelle (les liens `@id` gardaient des pseudos d'adversaires). Coups et pendules viennent de
  la base ouverte Lichess (CC0, novembre 2026) ; joueurs, classements, dates et identifiants sont fictifs.
  `pick.mjs` choisit les parties du banc dans un extrait Lichess ; `rules.cjs` (lisait les archives privées)
  supprimé. Dernier pseudo d'adversaire et adresse IP locale retirés de la documentation.
- **Import de sauvegarde** : le lien de chaque partie doit commencer par `https://www.chess.com/` (sinon le fichier
  est refusé) ; le bouton « Chess.com » du bilan n’apparaît que pour un tel lien.
- **Fichiers du dépôt public** : `COPYING` renommé `LICENSE` (texte GPL-3.0 inchangé) ; `SECURITY.md` (signalement
  privé GitHub) ; section « Configuration » du README (aucune variable d'environnement) ; `.gitignore` couvre
  aussi `.claude/settings.local.json` et `audit/`.
- **Recherche de secrets** : workflow `gitleaks` sur tout l'historique (droits `contents: read`, action épinglée
  par SHA, binaire vérifié par SHA-256) ; hook `scripts/hooks/pre-commit` facultatif, vérifié sur un faux jeton
  (commit refusé) et sur un commit propre (accepté).
- **Présentation GitHub** : `README.md` en anglais (badges, fonctionnalités, organisation du code, mention de
  non-affiliation en français conservée), `README.fr.md` en français ; `CONTRIBUTING.md` (installation, contrôles,
  règles du projet) et `SECURITY.md` en anglais ; modèles d'issues (bug, classification, idée ; failles renvoyées
  au signalement privé) et de pull request ; workflow `ci.yml` (`npm test`, `npm run build`, actions épinglées par
  SHA, droits en lecture) ; Dependabot mensuel groupé (npm, actions).
- **Vitrine GitHub** : en-tête des deux README refait (logo, accroche, lien « Essayer », badges moteur et PWA,
  capture de la revue, « Pourquoi », « Comment ça marche », galerie) ; captures dans `docs/images/` faites sur
  les données de test (joueurs fictifs, parties Lichess CC0), aucune donnée réelle ; `social-preview.png`
  (1280 × 640) à téléverser à la main dans Settings › Social preview. Description et sujets du dépôt mis à jour.
- **Dépôt renommé `corentinjc/chess-game-review`** (2026-12-09, l'ancienne URL redirige) : liens des README, du
  modèle d'issue et de la page À propos, nom du paquet, nom du fichier d'export. Gardés exprès : nom de la base
  IndexedDB et format de sauvegarde `bilan-echecs/1` (données existantes), dossier local.
- **Nom anglais sur GitHub** : « Chess Game Review » dans les README (le français garde « (Bilan de partie) »),
  CONTRIBUTING et `social-preview.png` (téléversée dans Settings › Social preview le 2026-12-09). Adresse
  `chess-game-review-app.vercel.app` ajoutée au projet Vercel (`chess-game-review.vercel.app` est prise) et
  utilisée par les README et le site du dépôt ; `bilan-echecs-nine.vercel.app` reste en service. Projet Vercel
  renommé `chess-game-review` (même identifiant). L'interface du site garde « Bilan de partie ». Nom gardé malgré
  la règle « jamais Game Review » (aucune marque « Game Review » trouvée chez Chess.com) : la règle vise désormais
  les noms de fonction ou d'écran (CLAUDE.md, CONTRIBUTING) ; « Game review » du README devient « Game analysis ».

## Revue CodeRabbit (P0 → P2)
- Moteur : erreur du Worker propagée (`onerror`), délai maximal d'initialisation, instance partagée recréée
  après échec.
- File : réservation atomique d'une partie (transaction Dexie), contrôleur d'annulation créé avant la
  réservation, relance demandée pendant la fin d'une boucle prise en compte, échec du calcul du temps restant
  sans effet sur l'analyse.
- Analyse : annulation vérifiée juste avant la publication.
- Validateur Claude : faits structurés lus en notation anglaise, réponse lue uniquement dans la notation
  demandée, coup de pion sans pièce (« jouer c3 ») vérifié contre les lignes ; 2 tests ajoutés.
- `/api/explain` : en-tête `Origin` obligatoire et de même hôte, limite en mémoire (20 appels par IP sur
  10 minutes, 200 par instance sur une heure, 429) ; README : pare-feu Vercel et plafond de dépense conseillés.
- Banc local `serve.cjs` : écoute sur 127.0.0.1, corps limité à 1 Mo, chemin vérifié avec séparateur.
- Second passage sur ces corrections, 6 remarques mineures traitées :
  - coup de pion nu après un autre coup (« e4 d5 ») vérifié ;
  - case d'une promotion (« e8=D ») non revérifiée comme coup ;
  - champs SAN des faits (menace, prise manquée, motifs) acceptés ;
  - purge de la limite par IP sans remise à zéro du compteur d'instance ;
  - Worker du moteur arrêté dès qu'il tombe en panne ;
  - temps restant périmé ignoré après la fin d'une partie.

## Reste à faire
- Calibrer les catégories sur Chess.com : il faut les décomptes de 5 à 10 bilans Chess.com (l'API ne les fournit
  pas).
- Vérifier « Expliquer avec l'IA » avec une vraie clé chez chaque fournisseur (appels depuis le navigateur non
  testés faute de clé).

## Vérifications
- `npm test` : 15 fichiers, 117 tests réussis ; `npm run test:engine` : 16 positions sur 16.
- `npm run build` : OK, et `check-bundle` ne trouve aucune clé dans `dist/`.
- Mobile (Playwright WebKit, iPhone 15 en 393 × 852 avec zones sûres simulées, et 852 × 393 en paysage) :
  aucun débordement horizontal sur Parties, Stats, Niveaux, Exercices, Réglages et Revue ; échiquier, deux
  barres de joueurs et commandes visibles sans défilement en portrait.
- Chrome, sur les parties de joueur_test : statistiques, Réessayer, exploration, Réglages (validation des seuils),
  option Claude sans serveur (note « le serveur a répondu 404 », gabarit conservé).
- Chrome, P2 : entraînement (coup faux → « Manqué », retour à +10 min ; bon coup → « Réussi » ; « Voir la
  solution » ; échiquier orienté côté Noirs) ; hors ligne sur `vite preview` serveur arrêté : page, chunk
  Entraînement et WASM (`application/wasm`) servis par le service worker, `/api` non mis en cache.
- Liste de vérification finale :
  - partie de 60 coups (120 demi-coups) : aucune tâche longue pendant l'analyse, retard maximal 21 ms ; partie
    de 45 coups avec la revue dans le Worker : aucune tâche longue du début à la fin, retard maximal 20 ms ;
  - largeur téléphone (390 px, processeur de bureau) : pas de défilement horizontal, tâches longues de 66 et
    73 ms au plus pendant l'analyse ;
  - positions de référence : 16 sur 16 (dont les 10 demandées) ;
  - dame en prise classée Gaffe et expliquée, mat manqué détecté et expliqué, texte Claude citant un coup
    absent rejeté, mois révolu jamais redemandé, analyse aux mêmes réglages jamais refaite, reprise après
    rechargement au bon endroit : tests unitaires ;
  - effectif n affiché sur chaque statistique, aucune leçon sous le seuil ;
  - mention de non-affiliation et licences présentes (pied de page, À propos, README) ;
  - aucune clé dans `dist/` (`check-bundle`).
- Chrome, revue guidée (partie 9ec91bc2, 90 demi-coups) : récapitulatif à l'ouverture, 11 moments clés de
  joueur_test, revue pas à pas jusqu'à « Terminer la revue » puis retour au récapitulatif, « Réessayer 20. De3?? »
  avec l'échiquier sous l'en-tête ; à 390 px : échiquier, barre et explication visibles ensemble, aucun
  défilement horizontal, page immobile pendant « Suivant ».
