// Méthode, limites, attributions et licences.
import { PageTitle } from '../components/NavIcon';
export function About() {
  return (
    <div className="stack narrow prose">
      <PageTitle icon="about">À propos</PageTitle>
      <p><strong>Site indépendant, non affilié à Chess.com.</strong> Données issues de l'API publique de Chess.com (<a href="https://www.chess.com/news/view/published-data-api" target="_blank" rel="noreferrer noopener">Published-Data API</a>). Aucune connexion à votre compte n'est demandée ni possible.</p>

      <h2 className="h3">Méthode</h2>
      <ul>
        <li>Chaque position est évaluée par Stockfish 19 (WebAssembly, un seul fil) dans votre navigateur, avec les trois meilleures lignes (MultiPV 3) à profondeur fixe.</li>
        <li>L'évaluation est convertie en probabilité de gain (Win %) selon la formule publiée par Lichess (scalachess, MIT) ; la perte de Win % causée par un coup donne sa catégorie. La précision par coup et par partie suit la formule documentée de Lichess (lila), réimplémentée et citée.</li>
        <li>Les explications sont produites par des règles à partir de faits calculés (matériel, menaces, motifs tactiques, lignes moteur). Le détail figure dans CLASSIFICATION.md du dépôt.</li>
        <li>Les précisions affichées par Chess.com, quand l'API les fournit, sont montrées à part et étiquetées : elles utilisent une autre méthode et ne sont pas les nôtres.</li>
      </ul>

      <h2 className="h3">Limites</h2>
      <ul>
        <li>Profondeur limitée (12 à 16) : sur des positions très tactiques, un coup peut être mal classé.</li>
        <li>« Brillant » et « Excellent » reposent sur des règles approximatives (sacrifice, coup unique) et restent rares par construction.</li>
        <li>Les variantes (Chess960, etc.) ne sont pas analysées ; les parties annulées sont exclues des statistiques.</li>
        <li>Tout est stocké dans ce navigateur (IndexedDB). Vider les données du site efface les analyses.</li>
        <li>Le site s'installe comme application et les analyses se consultent hors ligne ; la synchronisation et l'option Claude demandent une connexion.</li>
        <li>Les chances de gain ne tiennent pas compte du classement des joueurs : aucune source publiée et réutilisable n'a été trouvée pour cela.</li>
      </ul>

      <h2 className="h3">Licences et attributions</h2>
      <p>Ce site est un logiciel libre sous GPL-3.0-or-later, parce qu'il distribue Stockfish. Le code source est public.</p>
      <ul>
        <li>Stockfish 19 — moteur, équipe Stockfish ; portage WebAssembly stockfish.js de Nathan Rugg — GPL-3.0.</li>
        <li>Pièces « cburnett » de Colin M.L. Burnett — GPL-2.0-or-later.</li>
        <li>Noms d'ouvertures : lichess-org/chess-openings — CC0-1.0.</li>
        <li>Page « Par niveau » : échantillon de parties de la <a href="https://database.lichess.org/" target="_blank" rel="noreferrer noopener">base ouverte Lichess</a> — CC0. Ce sont des parties Lichess, pas des parties Chess.com.</li>
        <li>Formules Win % et découpage en phases : scalachess (Lichess) — MIT ; formule de précision : lila (Lichess, AGPL-3.0), réimplémentée sans copie de code.</li>
        <li>chess.js — BSD-2-Clause ; react-chessboard — MIT ; React, Vite, Tailwind CSS, Zod, Recharts — MIT ; vite-plugin-pwa et Workbox (service worker) — MIT ; Dexie — Apache-2.0 ; @anthropic-ai/sdk (côté serveur) — Apache-2.0.</li>
        <li>Polices Nunito et IBM Plex Mono — SIL Open Font License 1.1.</li>
      </ul>
    </div>
  );
}
