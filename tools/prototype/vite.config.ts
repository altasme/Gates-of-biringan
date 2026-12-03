import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/**
 * The visual overhaul prototype app (BV-93), built and served on its own so the game's files, scenes and build stay untouched.
 *   npx vite --config tools/prototype/vite.config.ts            (dev server; open /prototype.html)
 *   npx vite build --config tools/prototype/vite.config.ts      (dist/prototype/, ignored by git like dist/)
 *   npx vite preview --config tools/prototype/vite.config.ts --port 4174
 */
const root = resolve(import.meta.dirname, '../..');
export default defineConfig({
  root, base: './',
  build: { outDir: resolve(root, 'dist/prototype'), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2000, rolldownOptions: { input: resolve(root, 'prototype.html') } },
});
