import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves under /<repo>/. Set VITE_BASE=/kedi-merge/ in CI.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  build: { chunkSizeWarningLimit: 2000 },
  plugins: [VitePWA({ registerType: 'autoUpdate', manifest: false, injectRegister: false })],
});
