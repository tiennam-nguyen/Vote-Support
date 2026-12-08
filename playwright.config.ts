import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests/integration', fullyParallel: false, workers: 1, timeout: 30000, reporter: 'list' });