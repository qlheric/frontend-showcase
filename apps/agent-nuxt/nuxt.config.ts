// Forge · Agent 工作台 — Nuxt 4 SSR application.
// Runtime LLM switch: `NUXT_LLM_PROVIDER=mock` (default, deterministic, no network)
// or `NUXT_LLM_PROVIDER=openai-compatible` (+ NUXT_LLM_API_BASE / NUXT_LLM_MODEL / NUXT_LLM_API_KEY).
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt', '@nuxtjs/sitemap', '@nuxtjs/robots', 'nuxt-schema-org'],
  css: [
    '@showcase/tokens/tokens.css',
    '@showcase/ui-vue/style.css',
    '~/assets/css/flow.css',
    '~/assets/css/app.css',
  ],
  site: {
    url: 'https://forge-agent.showcase.example',
    name: 'Forge · Agent 工作台',
    description:
      'Nuxt 4 SSR 打造的 AI Agent 工作台演示：Nitro BFF 流式对话、工具调用可视化、受控 Markdown 渲染与可运行的工作流画布。',
    defaultLocale: 'zh-CN',
  },
  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Forge Showcase',
      url: 'https://forge-agent.showcase.example',
    },
  },
  robots: {
    allow: ['/'],
    disallow: ['/api/'],
    sitemap: '/sitemap.xml',
  },
  runtimeConfig: {
    // Server-only values. Override with NUXT_LLM_PROVIDER, NUXT_LLM_API_BASE,
    // NUXT_LLM_MODEL, NUXT_LLM_API_KEY and NUXT_MOCK_SPEED at runtime.
    llmProvider: 'mock',
    llmApiBase: '',
    llmModel: '',
    llmApiKey: '',
    mockSpeed: 1,
  },
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'Forge · Agent 工作台',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'color-scheme', content: 'dark light' },
        { name: 'theme-color', content: '#05070b' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      script: [
        {
          key: 'forge-theme',
          tagPriority: 'critical',
          // Applies the persisted theme before first paint to avoid a flash.
          innerHTML:
            "(function(){try{var t=localStorage.getItem('forge.theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}})();",
        },
      ],
    },
  },
});
