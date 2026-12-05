import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// /api/health → http://localhost:3000/health (dev i podgląd builda)
const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:3000',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
};

export default defineConfig({
  plugins: [
    react(),
    // PWA (T10): manifest + service worker, który trzyma w cache całą aplikację
    // (HTML, JS, CSS, ikony), więc po pierwszym wejściu startuje bez sieci.
    VitePWA({
      // Nowa wersja instaluje się sama przy następnym uruchomieniu, bez pytania użytkownika.
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Cyfrowa Tarcza: koordynacja w kryzysie',
        short_name: 'Cyfrowa Tarcza',
        description: 'Zgłoszenia, zasoby i koordynacja pomocy także bez internetu.',
        lang: 'pl',
        start_url: '/',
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
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Każdy adres aplikacji offline dostaje index.html (routing po stronie klienta)...
        navigateFallback: '/index.html',
        // ...ale zapytania do API nigdy nie są obsługiwane z cache; o danych decyduje IndexedDB + sync.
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
});
