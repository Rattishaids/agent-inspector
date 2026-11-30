import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false, workers: 1,
  timeout: 30000, expect: { timeout: 10000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:5174', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1512, height: 1100 } } }],
  webServer: [
    { command: 'npm run dev -- --mode test --port 5174', url: 'http://127.0.0.1:5174', reuseExistingServer: true },
    { command: 'npm run dev -- --mode judging --port 5175', url: 'http://127.0.0.1:5175', reuseExistingServer: false,
      env: { VITE_JUDGING_FIREBASE_PROJECT_ID: 'demo-inspector', VITE_JUDGING_FIREBASE_APP_ID: '1:123:web:test',
        VITE_JUDGING_FIREBASE_API_KEY: 'offline-test', VITE_JUDGING_ENTERPRISE_SITE_KEY: 'offline-test',
        VITE_JUDGING_HTTPS_ORIGIN: 'https://example.test', VITE_JUDGING_GOOGLE_SIGN_IN_ENABLED: 'false' } },
  ],
})
