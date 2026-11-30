import type { VitePWAOptions } from 'vite-plugin-pwa'

const YEAR = 60 * 60 * 24 * 365

const cacheFirst = (urlPattern: RegExp, cacheName: string, maxEntries: number) => ({
  urlPattern,
  handler: 'CacheFirst' as const,
  options: { cacheName, expiration: { maxEntries, maxAgeSeconds: YEAR }, cacheableResponse: { statuses: [0, 200] } },
})

export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'autoUpdate',
  includeAssets: ['icons/*.png', 'icons/*.svg'],
  manifest: {
    name: 'Hafiz',
    short_name: 'Hafiz',
    description: 'Koran auswendig lernen – حفظ القرآن',
    start_url: '/hafiz-app/',
    scope: '/hafiz-app/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#16233F',
    theme_color: '#16233F',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // Korantext wird vollständig mitgeliefert (≈ 7 MB), damit Festigen offline auch ungeöffnete Seiten kennt
    globPatterns: ['**/*.{js,css,html,svg,png}', 'data/meta.json', 'data/pages/*.json'],
    runtimeCaching: [
      cacheFirst(/\/data\/pages\/\d+\.json$/, 'quran-pages', 700),
      cacheFirst(/^https:\/\/everyayah\.com\/.*/i, 'recitation', 800),
      cacheFirst(/^https:\/\/audio\.qurancdn\.com\/.*/i, 'word-audio', 3000),
      cacheFirst(/\/assets\/[^/]+\.(?:wasm|mjs)$/, 'speech-runtime-local', 5),
      cacheFirst(/^https:\/\/cdn\.jsdelivr\.net\/npm\/@huggingface\/transformers@/i, 'speech-runtime', 20),
      cacheFirst(/^https:\/\/fonts\.googleapis\.com\/.*/i, 'google-fonts', 10),
      cacheFirst(/^https:\/\/fonts\.gstatic\.com\/.*/i, 'gstatic-fonts', 20),
    ],
  },
}
