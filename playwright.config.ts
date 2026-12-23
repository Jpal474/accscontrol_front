import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4300';
const backendURL = process.env.ACCS_TEST_BACKEND_URL;
if (backendURL && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(backendURL)) {
  throw new Error('ACCS_TEST_BACKEND_URL must be an HTTP loopback origin with an explicit port.');
}

export default defineConfig({
  testDir: './e2e',
  retries: 0,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.ACCS_TEST_BROWSER_PATH },
  },
  webServer: {
    command: 'npm run start -- --host 127.0.0.1 --port 4300',
    env: { BACKEND_URL: backendURL ?? 'http://127.0.0.1:1' },
    url: baseURL,
    timeout: 120_000,
  },
});
