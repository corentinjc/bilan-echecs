import { defineConfig } from 'vitest/config';

// Tests moteur : Stockfish lite-single en Node, lents (≈ 1 à 3 min).
export default defineConfig({
  test: {
    include: ['tests/engine/**/*.test.ts'],
    environment: 'node',
    testTimeout: 600_000,
    hookTimeout: 120_000,
  },
});
