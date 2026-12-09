# Contributing

Thanks for your interest in Chess Game Review. Issues and pull requests can be written in English or French.

## Ways to help

- **Report a bug**: open an issue with the steps to reproduce, the browser, and the game link if a game is
  involved.
- **Classification feedback**: if a move is classified differently from what you expect, give the game link, the
  move (for example `23. Qxf7+`), the analysis mode (Fast, Standard or Deep) and what you expected. Differences
  from Chess.com near a threshold are expected (see "Known limitations" in the README). A reproducible case still
  helps.
- **Code**: pick an open issue, or open one first to discuss a larger change.
- **Translations**: the interface is in French. An English interface is a welcome contribution; please open an
  issue first so we can agree on the approach.

Security problems must not be reported in a public issue: see [SECURITY.md](SECURITY.md).

## Development setup

Node 20 or newer.

```sh
npm install
npm run dev          # http://localhost:5173
```

Optional but recommended, the local secret-scanning hook (requires [gitleaks](https://github.com/gitleaks/gitleaks)):

```sh
git config core.hooksPath scripts/hooks
```

## Before opening a pull request

```sh
npm test             # unit tests
npm run build        # type check, build, and check that no key is in dist/
npm run test:engine  # required if you touched src/lib/analysis/ (real Stockfish, about 1 min)
```

CI runs `npm test` and `npm run build` on every pull request, and gitleaks scans the history.

Keep pull requests focused on one change, and explain why the change is needed. Files stay under 500 lines.

## Project rules

These rules come from the project's design decisions (`PROPOSITION.md`, in French). A pull request that breaks one
of them can't be merged as is.

**Data sources**
- The only Chess.com data source is the public API (`https://api.chess.com/pub/...`). No scraping, no unofficial
  endpoint, no login to a Chess.com account.
- The "By rating" page reads `public/data/openings-elo.json`, built from the open Lichess database (CC0). It is
  always presented as Lichess data.
- A past month already downloaded is never requested again, and an analysis with the same settings is never redone.

**Chess.com assets and naming**
- No file from Chess.com: no logo, no coach image, no pieces, no "Chess Sans" font, no copied icons.
- Never use "Game Review" as the name of a feature or screen (the project name "Chess Game Review" is allowed),
  and never use "CAPS". The Chess.com accuracy is always labelled separately and never presented as ours.
- The notice « Site indépendant, non affilié à Chess.com. Données issues de l'API publique de Chess.com. » stays
  visible on every page.

**Classification**
- Every threshold lives in `CLASSIFICATION_CONFIG` (`src/lib/analysis/classify.ts`). Any change bumps its
  `version` and updates `docs/CLASSIFICATION.md`, then `npm run test:engine` must pass.
- No speculation: formulas, formats and licenses are checked and sourced.

**AI explanations**
- There is no server and no site key. The user's key stays in `sessionStorage` (or `localStorage` if they choose
  to keep it), never in Dexie, never in the export, and is never sent to the site.
- The model receives only facts, the FEN and engine lines. An answer that cites a move, square or piece absent
  from that data is rejected and replaced by the template.

**Interface**
- Fonts: Nunito (text, tabular figures) and IBM Plex Mono (notation, FEN). Inter, Roboto, Arial and Space Grotesk
  are not used.
- Colors come from CSS variables. Dark theme by default, light theme available.
- AA contrast, full keyboard navigation, alt text, and icons whose shape carries the meaning.
- French notation (R D T F C) by default.

**Dependencies and licenses**
- The project is GPL-3.0-or-later. Check a new dependency's license with `npm view <package> license` and add it
  to the table in the README.

## License

By contributing, you agree that your contribution is licensed under GPL-3.0-or-later, like the rest of the
project.
