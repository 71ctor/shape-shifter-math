import { defineConfig, devices } from '@playwright/test'

// Browser tests. Run `npx playwright install chromium` once, then `npm run test:e2e`.
// Set PW_CHROMIUM to the path of a Chromium binary to use one that is already installed.
const executablePath = process.env.PW_CHROMIUM || undefined
const PORT = 4173

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  retries: 0,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off' },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } } },
    {
      name: 'phone',
      // Chromium with a phone sized screen and touch, so it runs with the same browser as the laptop.
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, launchOptions: { executablePath } },
    },
  ],
})
