import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:4300',
    channel: process.env['PLAYWRIGHT_CHANNEL'] ?? undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start -- --host 127.0.0.1 --port 4300',
    url: 'http://127.0.0.1:4300',
    env: { FIREBASE_EMULATORS: 'true' },
    timeout: 120000,
  },
});
