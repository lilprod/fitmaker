import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const impur = 'Module pur (CLAUDE.md) : ni horloge, ni hasard, ni DOM ; passe la valeur en paramètre.';

export default defineConfig(
  globalIgnores(['dist', 'dev-dist', 'docs', 'coverage', 'test-results', 'playwright-report']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // Scripts servis tels quels au navigateur.
    files: ['public/**/*.js'],
    languageOptions: { globals: globals.browser, sourceType: 'script' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
  {
    files: ['src/moteur/**/*.ts', 'src/donnees/suivi.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...[
          'window', 'document', 'navigator', 'localStorage', 'sessionStorage',
          'performance', 'crypto', 'setTimeout', 'setInterval', 'requestAnimationFrame',
        ].map((name) => ({ name, message: impur })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: impur },
        { object: 'Math', property: 'random', message: impur },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: impur },
        { selector: 'CallExpression[callee.name="Date"]', message: impur },
      ],
    },
  },
);
