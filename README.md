<div align="center">

<img src="public/favicon.svg" width="88" height="88" alt="Chess Game Review logo: a white queen on a green square">

# Chess Game Review

**Review your Chess.com games with Stockfish 19, right in your browser.**<br>
No account, no login, no server: enter a username and every move gets classified and explained.

[**Try it now →**](https://chess-game-review-app.vercel.app) · [Features](#features) · [Run it locally](#getting-started) ·
[Français](README.fr.md)

[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg)](LICENSE)
[![CI](https://github.com/corentinjc/chess-game-review/actions/workflows/ci.yml/badge.svg)](https://github.com/corentinjc/chess-game-review/actions/workflows/ci.yml)
[![gitleaks](https://github.com/corentinjc/chess-game-review/actions/workflows/gitleaks.yml/badge.svg)](https://github.com/corentinjc/chess-game-review/actions/workflows/gitleaks.yml)
![Engine: Stockfish 19 (WebAssembly)](https://img.shields.io/badge/engine-Stockfish%2019%20WASM-81b64c)
![PWA: works offline](https://img.shields.io/badge/PWA-works%20offline-4a8229)

<img src="docs/images/review.png" alt="Review screen: the board after the move 24… Rxf7 marked Brilliant, the evaluation graph, the explanation « Sacrifice correct » and the classified move list">

</div>

> Site indépendant, non affilié à Chess.com. Données issues de l'API publique de Chess.com.
>
> *(Independent site, not affiliated with Chess.com. Data from the public Chess.com API.)*

## Why Chess Game Review?

- **Free, with no quota.** The engine runs on your own machine, so you can review every game you've played.
- **No account, no login.** A Chess.com username is all it takes. Games come from the public Chess.com API.
- **Private.** Games, analyses and training stay in your browser. No backend, no analytics.
- **Works offline.** Install it as an app: reviews already computed open without a network, engine included.
- **Transparent.** Every formula and threshold is documented with its source in
  [`docs/CLASSIFICATION.md`](docs/CLASSIFICATION.md), and versioned.
- **Learn from your own games.** Your mistakes come back as puzzles, with spaced repetition.
- **Open source.** GPL-3.0-or-later, like Stockfish.

## How it works

1. **Enter a Chess.com username.** Monthly archives come from the public API. A finished month is downloaded once.
2. **Pick the games to analyse.** Stockfish 19 runs in a Web Worker: about 6 s for an 80-ply game in fast mode on a
   laptop, 84 s in deep mode (see [Performance](#performance)).
3. **Walk through the review.** Classified moves, accuracy for both sides, an evaluation graph and the key
   moments, each with an explanation. Then open your statistics and train on your own mistakes.

The interface is in French and uses French piece notation (R D T F C) by default. English notation can be
selected in Settings.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/stats.png" alt="Statistics page: results by time control and the share of each move category"></td>
    <td width="50%"><img src="docs/images/training.png" alt="Training page: a position from one of your games with the question « White to play: best move? »"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/levels.png" alt="By rating page: opening statistics by rating band, labelled as open Lichess data"></td>
    <td width="50%" align="center"><img src="docs/images/mobile.png" width="220" alt="The review screen on a phone: board, evaluation and move list stacked vertically"></td>
  </tr>
</table>

<sub>Screenshots use the test fixture: fictitious players, games from the open Lichess database (CC0).</sub>

## Features

- **Game analysis**: Stockfish runs in a Web Worker (no server). Moves are classified with documented thresholds,
  each side gets an accuracy score, and the review walks through the key moments.
- **Explanations**: templates built from engine facts (threats, missed captures, tactical motifs). AI
  explanations are optional and use the user's own key with any provider. The site never sees the key.
- **Statistics and training**: results by opening and time control, with sample sizes shown. Training replays
  your own mistakes, misses and blunders with spaced repetition.
- **By rating** (`#/niveaux`): opening statistics by rating band, from the open Lichess database (CC0). This page
  is labelled as Lichess data and is never presented as Chess.com data.
- **Offline**: installable PWA. Reviews already computed stay available without a network, engine included.
- **Private by design**: everything stays in the browser (IndexedDB). A JSON export serves as a backup.

## Getting started

Requirements: Node 20 or newer.

```sh
npm install
npm run dev          # copies the engine into public/engine, then starts Vite on http://localhost:5173
npm test             # unit tests (no engine)
npm run test:engine  # 16 reference positions classified by the real Stockfish (≈ 1 min)
npm run build        # tsc, Vite build, then a check that no key ended up in dist/
node scripts/build-elo-openings.mjs 2026-11 800   # rebuilds public/data/openings-elo.json (needs curl and zstd)
```

The "By rating" page reads `public/data/openings-elo.json`. The script builds it by streaming the first megabytes
(800 here) of a monthly archive of the open Lichess database. The archive is never stored in full.

## Project layout

| Path | Contents |
|---|---|
| `src/lib/analysis/` | Win%, move classification (`CLASSIFICATION_CONFIG`), accuracy, tactical facts |
| `src/lib/engine/` | Stockfish Worker client, UCI parsing, engine settings |
| `src/lib/services/` | Monthly archive sync and analysis queue |
| `src/lib/chesscom/` | Public API client and Zod validation |
| `src/lib/explain/` | Explanation templates, AI providers, answer validator |
| `src/lib/stats/` | Statistics, Wilson intervals, lessons |
| `src/app/` | React interface (pages, components, settings) |
| `docs/CLASSIFICATION.md` | Every formula and threshold, with its source |
| `scripts/` | Engine copy, bundle check, opening data builders, benchmark |

The design notes are in French: `PROPOSITION.md` holds the validated decisions, `docs/CLASSIFICATION.md` the
formulas and thresholds, and `PROGRESS.md` the progress log.

## Contributing

Contributions are welcome: bug reports, classification feedback (with the game link and the move), translations
and code. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Issues and pull requests can be written in English or
French.

## Configuration

No environment variable is needed, in development or on Vercel, so the repository has no `.env.example`: nothing
reads `.env`. Don't put a key there, because a `VITE_*` variable would end up in the public bundle.
`npm run build` checks that no key is in `dist/` (`scripts/check-bundle.mjs`).

The only secret is the optional AI key. Each user enters it under Réglages › « Explications par IA », and it stays
in their browser (see "Deploying to Vercel").

Secret scanning: the `.github/workflows/gitleaks.yml` workflow scans the whole history on every push and pull
request, with read-only permissions. Locally, an optional hook rejects a commit that contains a secret (gitleaks
must be installed): `git config core.hooksPath scripts/hooks`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Deploying to Vercel

The site is static, built by Vite into `dist/`, with no server function.

```sh
npx vercel            # preview deployment
```

- **Headers.** The `lite-single` engine build doesn't use `SharedArrayBuffer`, so the
  `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers are **not** needed. `vercel.json` adds:
  - long-lived caching for versioned files (`/assets`, `/engine`);
  - `Content-Type: application/wasm` for the engine;
  - a few security headers.
- **AI explanations.** Optional. They use the user's key with the provider of their choice: Anthropic, OpenAI,
  Gemini, Mistral, OpenRouter, Groq, Ollama, LM Studio or any OpenAI-compatible service. The key is entered in
  Settings and kept in `sessionStorage`, or in `localStorage` if the user ticks "keep the key". It never enters the
  Dexie database, so it is never exported. The request goes straight from the browser to the provider: the site
  has no key and no proxy. For this, the CSP allows `connect-src https:` as well as `http://localhost:*` and
  `http://127.0.0.1:*` (local models).

## Licenses and attributions

The code is licensed under **GPL-3.0-or-later** (see [LICENSE](LICENSE)), because the site distributes Stockfish.

| Component | License | Role |
|---|---|---|
| Stockfish 19 (Stockfish team), `stockfish` npm port by Nathan Rugg | GPL-3.0 | Analysis engine |
| "cburnett" pieces, Colin M.L. Burnett | GPL-2.0-or-later | Board |
| lichess-org/chess-openings | CC0-1.0 | Opening names, theory moves |
| Open Lichess database (database.lichess.org), games of 1 November 2026 | CC0 | "By rating" page (`public/data/openings-elo.json`); test games (`tests/fixtures/month.json`, with fictitious players, ratings and dates) and benchmark games (`scripts/bench/games.json`) |
| scalachess (Lichess): Win%, game phase split | MIT | Ported formulas |
| Accuracy | — | Own formula, parameters fitted on the accuracies returned by the Chess.com API (`docs/CLASSIFICATION.md` § 4) |
| chess.js | BSD-2-Clause | Rules, SAN, FEN |
| Dexie | Apache-2.0 | IndexedDB |
| React, react-chessboard, Recharts, Zod, Vite, Tailwind CSS | MIT | Interface and tooling |
| vite-plugin-pwa, Workbox (Google) | MIT | Service worker: installation and offline mode |
| Nunito, IBM Plex Mono (@fontsource) | OFL-1.1 | Fonts |

Licenses were checked with `npm view <package> license` on 2026-12-08.

The threshold for the basic categories comes from Chess.com help article 8572705. Only the numeric values are
reused; no visual or naming element from Chess.com is used.

## Performance

Timings use the `lite-single` engine (1 thread, MultiPV 3, Hash 64) and analyse every position of an 80-ply rapid
game: one game from the test account, since replaced in the benchmark by a Lichess game of the same length. Details
are in `PROPOSITION.md` § 2.

| Mode | Depth | Computer (MacBook Pro M3 Pro, Chrome 158) | Max. interface delay |
|---|---|---|---|
| Fast | 12 | 5.5 s | 1 ms |
| Standard | 14 | 24.9 s | 2 ms |
| Deep | 16 | 84.0 s | 2 ms |

A 60-move game (120 plies) takes about 1.5 times as long. The interface doesn't block: all the work runs in a
Worker.

**Phones: not measured yet.** A real phone is needed. The benchmark is ready (`scripts/bench`, `?tel`), and no
figure is extrapolated. On a touch device with 8 cores or fewer (`pointer: coarse` and
`navigator.hardwareConcurrency` ≤ 8), fast mode drops to depth 10.

## Known limitations

**Expected differences from Chess.com**
- The two sites use different engines, depths and expected-points models. Chess.com doesn't publish its rules for
  Brilliant, Great and Miss. Ours are documented in `docs/CLASSIFICATION.md`.
- Expect different categories for moves close to a threshold.
- Accuracy is fitted on the 336 accuracies the Chess.com API returns for our games. At depth 14, the mean
  difference is 4.3 points (44 % of games within 3 points). It is slightly larger at depths 12 and 16, and for
  players much stronger than those in the sample (100 to 950).

**Limited depth (12 to 16)**
- In very tactical positions, a move can be misclassified.
- When the played move isn't in the MultiPV, its Win% comes from the next position. Measured on 35 inaccuracies,
  6 change category compared with a dedicated search.

**Patterns not recognised**
- Patterns are detected statically (SEE, rays) on the first 3 moves of a line.
- Not recognised:
  - deflection, decoy, interference, zwischenzug, blockade;
  - stalemate as a resource;
  - theoretical endgames (opposition, Lucena, Philidor);
  - mates other than the back-rank mate;
  - subtle relative pins;
  - sacrifices whose gain comes after 10 plies.
- SEE ignores pins and checks.

**Expected points by rating**
- Win% depends only on the evaluation, not on the players' ratings: no published source with reusable
  coefficients was found. The extension point is described in `docs/CLASSIFICATION.md`.

**Offline**
- Once loaded, the site installs as a PWA, and reviews already computed open without a network, engine included.
  Syncing and AI explanations (except with a local model) need a connection.

**AI explanations**
- A text is rejected if it cites a move, square or piece absent from the facts. General strategic reasoning can't
  be checked automatically, though, so a plausible but wrong sentence remains possible.
- Each request is billed by the provider to the user's account, and the site doesn't show that cost.
- A key kept in the browser can be read by a malicious extension or script in that browser. Use a dedicated key
  with a spending cap.

**Statistics with few games**
- Each statistic shows its sample size n.
- Below the minimum threshold (20 by default), no lesson is offered. A difference between two groups is shown only
  when the Wilson interval supports it.
- With a few dozen games, percentages by opening or time control remain very noisy.

**Other**
- Variants (Chess960, etc.) are not analysed.
- All data stays in the browser (IndexedDB), so clearing the site's data erases it. The JSON export serves as a
  backup.
