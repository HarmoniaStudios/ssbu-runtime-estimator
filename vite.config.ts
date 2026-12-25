/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// GitHub Pages serves from https://<user>.github.io/<repo-name>/
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/ssbu-runtime-estimator/',
  plugins: [vue(), tailwindcss()],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
