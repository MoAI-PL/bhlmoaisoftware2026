import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

// /api/health -> http://localhost:3000/health
const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:3000',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
};

// Plan B (`--mode lan`): front i serwer z laptopa, telefony w tym samym hotspocie.
// Kamera i service worker wymagają HTTPS, więc stawiamy certyfikat samopodpisany.
export default defineConfig(({ mode }) => ({
  // GitHub Pages publikuje pod /<nazwa repo>/, lokalnie aplikacja jest pod /
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    mode === 'lan' && basicSsl(),
    // Service worker trzyma aplikację w cache, więc po pierwszym wejściu startuje bez sieci
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Cyfrowa Tarcza: koordynacja w kryzysie',
        short_name: 'Cyfrowa Tarcza',
        description: 'Zgłoszenia, zasoby i koordynacja pomocy także bez internetu.',
        lang: 'pl',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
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
        // dane idą przez IndexedDB i sync, API nigdy nie odpowiada z cache
        navigateFallbackDenylist: [/^\/api/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    host: true, // dostęp z telefonu w tej samej sieci (http://IP-laptopa:5173)
    proxy: apiProxy,
  },
  preview: {
    host: true,
    proxy: apiProxy,
  },
}));
