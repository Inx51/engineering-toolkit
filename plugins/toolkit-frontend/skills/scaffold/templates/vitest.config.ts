// FE-40: unit and component tests run with Vitest, next to the code they test (TST-05); the Playwright
// e2e tests in `e2e/` are the acceptance layer and never run here. A framework merges this into its own
// Vite config instead (e.g. `sveltekit()` in `plugins`).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**'],
    // TST-10: no state leaks between tests.
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
