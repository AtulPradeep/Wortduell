import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Wortduell — German Duel',
        short_name: 'Wortduell',
        description: 'Learn German together. Duel daily.',
        theme_color: '#7C5CFF',
        background_color: '#0E0C17',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        importScripts: ['sw-notifications.js'],
        // the full dictionary is loaded one letter at a time and then kept for offline use
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/dict/'),
            handler: 'CacheFirst',
            options: { cacheName: 'wd-dictionary-v1', expiration: { maxEntries: 60 } },
          },
          {
            // grammar exercises from real sentences, one file per level
            urlPattern: ({ url }) => url.pathname.startsWith('/grammar/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'wd-grammar-v1', expiration: { maxEntries: 10 } },
          },
        ],
        // never cache Supabase API responses — data must always be live
      },
    }),
  ],
})
