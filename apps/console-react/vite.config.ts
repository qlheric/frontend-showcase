import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  build: {
    target: 'es2022',
    // ECharts + Radix + motion make the console chunk intentionally rich; the
    // default warning threshold is tuned so real regressions still surface.
    chunkSizeWarningLimit: 1600,
  },
});
