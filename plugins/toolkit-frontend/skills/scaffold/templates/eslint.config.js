// FE-42: ESLint for the frontend. Each rule names the principle it enforces. A framework adds its plugin's
// flat config after `typescript` (e.g. `...svelte.configs.recommended` from eslint-plugin-svelte) and its
// own inline-style rule (FE-20, e.g. `react/forbid-dom-props` with `style`).
import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import playwright from 'eslint-plugin-playwright';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const tests = ['**/*.test.*', '**/*.spec.*', 'e2e/**'];

// FE-23: translations come from a CMS, not an i18n library.
const i18nLibraries = ['i18next', 'react-i18next', 'vue-i18n', 'svelte-i18n', 'react-intl', '@formatjs/*', 'next-intl', 'typesafe-i18n', '@angular/localize', '@inlang/paraglide-js'];

// FE-14: flags are evaluated in the BFF; no flag SDK in the browser.
const flagSdks = ['@openfeature/web-sdk', '@openfeature/react-sdk', '@openfeature/angular-sdk', 'launchdarkly-js-client-sdk', 'launchdarkly-react-client-sdk', '@launchdarkly/*', 'unleash-proxy-client', '@unleash/proxy-client-*', 'flagsmith', '@growthbook/growthbook', '@growthbook/growthbook-react', 'configcat-js', 'configcat-js-ssr', '@devcycle/*', '@splitsoftware/*'];

const browserStorage = 'FE-10: the session lives in the BFF cookie; tokens never go to browser storage. Other use needs a disable comment with its reason.';

export default defineConfig([
  // FE-11: the generated API client is regenerated, never edited or linted.
  globalIgnores(['dist/', 'build/', 'coverage/', 'playwright-report/', 'test-results/', 'reports/', '**/generated/']),

  js.configs.recommended,
  // FE-01: TypeScript strict, type-aware.
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    // FE-42: unused disable comments are errors.
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },

  // STR-15: a disable comment carries its reason after `--`.
  comments.recommended,
  {
    rules: {
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': ['error', { allowWholeFile: true }],
    },
  },

  {
    rules: {
      // STR-01: cyclomatic complexity at most 3 (tests exempt, below).
      complexity: ['error', 3],
      // STR-03: bodies at most 25 lines; ESLint counts the signature and closing brace too, hence 27.
      'max-lines-per-function': ['error', { max: 27, skipBlankLines: true, skipComments: true }],
      // STR-04: about 300 lines per file (a component or module is the frontend's class).
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: i18nLibraries, message: 'FE-23: translations come from the CMS; no i18n library in the frontend.' },
            { group: flagSdks, message: 'FE-14: evaluate flags in the BFF and pass them to the page; no flag SDK in the browser.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: browserStorage },
        { name: 'sessionStorage', message: browserStorage },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'localStorage', message: browserStorage },
        { object: 'window', property: 'sessionStorage', message: browserStorage },
      ],
    },
  },

  // STR-01: tests are exempt from the complexity limit; STR-03: acceptance (e2e) tests from the length limit.
  { files: tests, rules: { complexity: 'off' } },
  { files: ['e2e/**'], rules: { 'max-lines-per-function': 'off' } },

  // FE-40, FE-41: Playwright e2e tests; locators by role or label, never CSS or XPath.
  {
    files: ['e2e/**'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-raw-locators': 'error',
    },
  },

  // Config files run in Node and aren't part of the TypeScript project.
  {
    files: ['**/*.{js,cjs,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
]);
