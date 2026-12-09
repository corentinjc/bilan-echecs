## What and why

<!-- What does this change, and why is it needed? Link the issue: "Closes #…". English or French. -->

## Checks

- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] `npm run test:engine` passes (required if `src/lib/analysis/` changed)
- [ ] `CLASSIFICATION_CONFIG.version` bumped and `docs/CLASSIFICATION.md` updated (if a threshold changed)
- [ ] No Chess.com asset, no secret, no personal data (usernames, emails) in code, fixtures or screenshots
- [ ] Files stay under 500 lines
