import { defineConfig } from '@playwright/test'

const port = Number(process.env.QA_PORT ?? 3440)
const baseURL = 'http://127.0.0.1:' + port
const output = 'qa-output/' + port

export default defineConfig({
  testDir: './e2e',
  outputDir: output + '/results',
  forbidOnly: true,
  timeout: 35_000,
  expect: { timeout: 8_000 },
  workers: 2,
  reporter: [['list'], ['html', { outputFolder: output + '/report', open: 'never' }]],
  use: {
    baseURL,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1600, height: 1000 } } },
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    command: 'node e2e/server.mjs',
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
