// @ts-expect-error : module Node, sans @types/node dans ce projet.
import { webcrypto } from 'node:crypto'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Node 18 n'expose pas la variable globale « crypto » dont Workbox a besoin
// pour générer le service worker. On la fournit ici (sans effet en Node ≥ 19).
const g = globalThis as { crypto?: unknown }
if (!g.crypto) g.crypto = webcrypto

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA : rend l'app installable (icône sur l'écran d'accueil) et met en
    // cache la « coquille » de l'app pour qu'elle s'ouvre même hors-ligne.
    // registerType 'autoUpdate' = la nouvelle version s'installe toute seule.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['cart.svg'],
      // On ne minifie pas le service worker : sa minification tourne dans un
      // worker thread où la variable globale « crypto » manque (Node 18).
      // Le SW est minuscule, l'impact est négligeable.
      workbox: { mode: 'development' },
      minify: false,
      manifest: {
        lang: 'fr',
        name: 'Frigo & post-its — Liste de courses',
        short_name: 'Mon Frigo',
        description: 'Listes de courses sur un frigo : partage, photos, déco.',
        theme_color: '#16a34a',
        background_color: '#cdd2d8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          // 'maskable' : l'icône remplit bien la pastille ronde d'Android.
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
