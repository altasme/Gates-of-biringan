/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// base './' lets the same build run from GitHub Pages sub-paths and Capacitor.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node' },
});
