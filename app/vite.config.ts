import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages publikuje pod /<nazwa repo>/, lokalnie aplikacja jest pod /
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    // Po pierwszym wejściu symulator i mapa działają bez sieci
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Odnalezieni: symulator siatki',
        short_name: 'Odnalezieni',
        description: 'Jak ślad zgubionej osoby wędruje od telefonu do telefonu bez internetu.',
        lang: 'pl',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#0b3d91',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,pmtiles}'],
        // plik mapy ma ok. 2,2 MB, domyślny limit to 2 MB
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { host: true },
});
