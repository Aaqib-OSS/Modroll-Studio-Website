import { defineConfig, devices } from '@playwright/test';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: ci,
  retries: 0,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:8799',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testIgnore: 'links.spec.js' },
  ],
  webServer: {
    // wrangler serves dist the way Cloudflare does: the 404 page with its status, _redirects, and /x.html to /x.
    // --local keeps the AI binding off, so it needs no login and no test reaches Workers AI.
    command: 'npm run build && npx wrangler dev --local --port 8799',
    url: 'http://localhost:8799',
    reuseExistingServer: !ci,
    env: { WRANGLER_SEND_METRICS: 'false' },
    timeout: 120000,
  },
});
