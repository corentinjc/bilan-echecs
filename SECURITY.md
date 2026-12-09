# Security

## Reporting a vulnerability

Please don't open a public issue. Use GitHub's private reporting: the repository's **Security** tab, then
**Report a vulnerability**. Only the maintainers can see the report. Reports can be written in English or French.

If you can, include:
- the commit or deployment URL concerned;
- the steps to reproduce;
- the impact (what an attacker gains).

This is a personal project maintained in spare time, so there is no guaranteed response time, but every report is
read. The fix is published before any disclosure.

## Scope

The site is static: no server, no account, no remote database. Data stays in the browser (IndexedDB), and the
optional AI key stays in `sessionStorage` or `localStorage`.

In scope: the code in this repository and the site deployed from it. Out of scope:
- the public Chess.com API;
- the AI providers called with the user's key;
- Stockfish and the other dependencies: please report to their projects.
