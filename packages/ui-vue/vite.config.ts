import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const entry = fileURLToPath(new URL('./src/index.ts', import.meta.url));

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry,
      name: 'ShowcaseUI',
      fileName: () => 'index.js',
      formats: ['es'],
    },
    cssCodeSplit: false,
    emptyOutDir: false,
    rollupOptions: {
      external: ['vue', 'reka-ui'],
      output: {
        assetFileNames: (asset) => (asset.name?.endsWith('.css') ? 'style.css' : asset.name ?? ''),
        globals: { vue: 'Vue', 'reka-ui': 'RekaUI' },
      },
    },
  },
});
