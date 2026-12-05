import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        eleve: fileURLToPath(new URL('./eleve.html', import.meta.url)),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Ceintures de calcul mental',
        short_name: 'Ceintures',
        description: 'Tests, correction papier et tableau de bord des ceintures de calcul mental (CP au CM2)',
        theme_color: '#1e3a8a',
        background_color: '#f8fafc',
        display: 'standalone',
        lang: 'fr',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,woff,svg,json,mjs}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: null,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
