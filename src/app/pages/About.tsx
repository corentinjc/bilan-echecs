// Mention d'indépendance, attributions et licences (la méthode et les limites sont dans Réglages › Aide).
import { PageTitle } from '../components/NavIcon';
export function About() {
  return (
    <div className="stack narrow prose">
      <PageTitle icon="about">À propos</PageTitle>
      <p><strong>Site indépendant, non affilié à Chess.com.</strong> Données issues de l'API publique de Chess.com (<a href="https://www.chess.com/news/view/published-data-api" target="_blank" rel="noreferrer noopener">Published-Data API</a>). Aucune connexion à votre compte n'est demandée ni possible.</p>

      <p>Méthode, définitions et limites : <a href="#/reglages">Réglages › Aide</a>.</p>

      <h2 className="h3">Licences et attributions</h2>
      <p>Ce site est un logiciel libre sous GPL-3.0-or-later, parce qu'il distribue Stockfish. Code source : <a href="https://github.com/corentinjc/chess-game-review" target="_blank" rel="noreferrer noopener">github.com/corentinjc/chess-game-review</a> ; Stockfish est servi sans modification (paquet npm stockfish 19.0.1, sources : <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer noopener">github.com/nmrugg/stockfish.js</a>).</p>
      <ul>
        <li>Stockfish 19 — moteur, équipe Stockfish ; portage WebAssembly stockfish.js de Nathan Rugg — GPL-3.0.</li>
        <li>Pièces « cburnett » de Colin M.L. Burnett — GPL-2.0-or-later.</li>
        <li>Noms d'ouvertures : lichess-org/chess-openings — CC0-1.0.</li>
        <li>Page « Par niveau » : échantillon de parties de la <a href="https://database.lichess.org/" target="_blank" rel="noreferrer noopener">base ouverte Lichess</a> — CC0. Ce sont des parties Lichess, pas des parties Chess.com.</li>
        <li>Formules Win % et découpage en phases : scalachess (Lichess) — MIT ; formule de précision : propre au site, ajustée sur les précisions que publie l'API Chess.com.</li>
        <li>chess.js — BSD-2-Clause ; react-chessboard — MIT ; React, Vite, Tailwind CSS, Zod, Recharts — MIT ; vite-plugin-pwa et Workbox (service worker) — MIT ; Dexie — Apache-2.0.</li>
        <li>Polices Nunito et IBM Plex Mono — SIL Open Font License 1.1.</li>
      </ul>
    </div>
  );
}
