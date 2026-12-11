import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * vite.config.ts
 * Builds ONLY the React renderer process.
 * The Electron main/preload are compiled separately via tsc (tsconfig.node.json).
 * In dev, Electron is launched by electron/wait-for-vite.cjs after Vite starts.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Ensure the base URL works for Electron file:// protocol in production
  base: './',
});
