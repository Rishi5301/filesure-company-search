import { defineConfig } from '@playwright/test'

export default defineConfig({
  globalSetup: './servers.ts',
  outputDir: '../../.next/e2e', // what a failed test leaves behind, out of Git's sight
  workers: 1, // two tests make the shared database slow or closed for a moment
  forbidOnly: !!process.env.CI,
  use: { baseURL: process.env.APP, trace: 'retain-on-failure', viewport: { width: 1280, height: 800 } },
})
