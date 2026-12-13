import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Vitest runs tests/. Playwright runs e2e/ (npm run test:e2e).
  test: { exclude: ['e2e/**', 'node_modules/**', 'dist/**'] },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
