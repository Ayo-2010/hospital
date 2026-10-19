export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: false },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  colorMode: { preference: 'light', fallback: 'light' },
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL || '',
    // Signs the session cookie. Never falls back to a usable secret in
    // production — the server refuses to issue sessions without one.
    authSecret:
      process.env.AUTH_SECRET ||
      (process.env.NODE_ENV === 'production'
        ? ''
        : 'medcore-local-development-secret-not-for-production'),
    public: {
      apiBase: '/api/v1',
      appName: 'MedCore Hospital',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#0369a1' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap',
        },
      ],
    },
  },
  nitro: {
    routeRules: {
      // API responses are per-user: never cached, never shared.
      // Same-origin only — no wildcard CORS.
      '/api/**': { headers: { 'cache-control': 'no-store' } },
    },
    externals: {
      inline: ['@vue/devtools-api'],
    },
  },
  ssr: true,
  experimental: {
    payloadExtraction: false,
  },
})
