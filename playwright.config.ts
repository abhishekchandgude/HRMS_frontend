import { defineConfig, devices } from '@playwright/test'

// Keep the browser inside node_modules (installed with PLAYWRIGHT_BROWSERS_PATH=0); never use a system browser.
process.env.PLAYWRIGHT_BROWSERS_PATH = '0'

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173'
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE_URL)) throw new Error(`E2E tests only run against localhost, not ${BASE_URL}`)

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    headless: true,
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
    channel: undefined,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'e2e', dependencies: ['setup'], testIgnore: /auth\.setup\.ts/ },
  ],
  // Reuse the dev servers if they are running; otherwise start them locally.
  webServer: [
    {
      command: '..\\hrms_backend\\.venv\\Scripts\\python ..\\hrms_backend\\manage.py runserver 127.0.0.1:8000 --noreload',
      url: 'http://127.0.0.1:8000/api/v1/crypto/public-key/',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    { command: 'npm run dev', url: BASE_URL, reuseExistingServer: true, timeout: 120_000 },
  ],
})
