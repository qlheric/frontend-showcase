import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

// Plain Vitest (happy-dom) + the Vue SFC plugin. The app's pure logic and
// presentational components run without the Nuxt runtime; aliases mirror the
// Nuxt tsconfig so `~/lib/*` and `#shared/*` resolve identically in tests.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./app', import.meta.url)),
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.spec.ts', 'app/**/*.spec.ts'],
    setupFiles: ['./test/setup.ts'],
  },
});
