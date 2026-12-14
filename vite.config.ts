import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Content Security Policy for the built page: only the game's own files, plus the inline theme
 * script by its hash. Not used by the dev server, which needs inline scripts and a websocket.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          (m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`,
        );
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          // The page and the DOM dialogs style elements inline.
          "style-src 'self' 'unsafe-inline'",
          // Phaser turns loaded files into blob: and keeps its built-in textures as data:.
          "img-src 'self' data: blob:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; ');
        return html.replace(
          '<meta charset="UTF-8" />',
          (charset) =>
            `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        );
      },
    },
  };
}

// GitHub Pages serves under /<repo>/. The deploy workflow sets VITE_BASE=/kedi-merge/.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  build: { chunkSizeWarningLimit: 2000 },
  plugins: [
    contentSecurityPolicy(),
    VitePWA({
      // 'prompt' without ever prompting: a new version waits and takes over on the next launch,
      // so an update never reloads the game mid-play.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Kedi Merge',
        short_name: 'Kedi Merge',
        lang: 'tr',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#fde7ef',
        background_color: '#fde7ef',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,html,png,json,webmanifest}'] },
    }),
  ],
});
