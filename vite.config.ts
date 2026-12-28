import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // PWA minimale (phase 0). `prompt` : une nouvelle version attend la fermeture de
    // l'application, elle ne coupe jamais une séance. Annonce de mise à jour en phase 5.
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icone.svg'],
      manifest: {
        name: 'FitMaker',
        short_name: 'FitMaker',
        description: 'Des séances de sport guidées, à la maison.',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#ffc21a',
        theme_color: '#ffc21a',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
      },
    }),
  ],
});
