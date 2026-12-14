import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: 0,
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm start --port 3000',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      AUTH_SECRET: 'playwright-e2e-test-only-secret-at-least-32-bytes-long',
      DATABASE_URL: 'pglite://.local-pgdata-e2e',
      APP_BASE_URL: 'http://localhost:3000',
    },
  },
});
