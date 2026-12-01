/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

// Content-Security-Policy for the shipped build, as a <meta> tag because GitHub Pages cannot set headers.
// Build-only (the dev server needs a websocket and inline scripts). Pattern from altasme/phaser4-gamedev.
// Loosen a directive only for a host we actually load from (e.g. a Play Billing or backend endpoint).
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "media-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self' data: blob:", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'self'", "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  };
}

// base './' lets the same build run from GitHub Pages sub-paths and Capacitor.
export default defineConfig({
  base: './',
  plugins: [contentSecurityPolicy()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      // Phaser in its own chunk: its hash only changes on an engine upgrade, so patches stay cache-friendly.
      output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } },
    },
  },
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'], environment: 'node' },
});
