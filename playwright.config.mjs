// Browser tests for the course app (B9). Run: npx playwright test
// The tests open the built single file over file://, as a learner does by double-click.
// COURSE_HTML=/path/to/file.html tests another build (default: the committed file).
// WebKit runs only where its system libraries are installed: RR_WEBKIT=1 npx playwright test
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: /.*\.spec\.mjs$/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { trace: 'retain-on-failure', viewport: { width: 1440, height: 900 } },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    ...(process.env.RR_WEBKIT === '1' ? [{ name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } }] : []),
  ],
});
