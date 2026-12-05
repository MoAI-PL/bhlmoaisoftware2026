/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// na GitHub Pages strona żyje pod /nazwa-repo/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/bhlmoaisoftware2026/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
}));
