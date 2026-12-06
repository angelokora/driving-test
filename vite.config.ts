import { defineConfig } from 'vitest/config';

export default defineConfig(({ command }) => ({
  // GitHub Pages sert le site sous /driving-test/. Le serveur de dev reste à la racine.
  base: command === 'build' ? '/driving-test/' : '/',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
}));
