import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves under /<repo>/. The deploy workflow sets VITE_BASE=/kedi-merge/.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  build: { chunkSizeWarningLimit: 2000 },
  plugins: [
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
