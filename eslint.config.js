import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'public'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Text is never parsed as HTML: saves and other input are shown with textContent only.
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]',
          message: 'Use textContent / DOM nodes; HTML strings are not allowed.',
        },
        {
          selector: 'MemberExpression[property.name="toUpperCase"]',
          message: 'Turkish text needs toLocaleUpperCase("tr-TR"): use upper() from render/format.',
        },
      ],
      'no-eval': 'error',
      'no-new-func': 'error',
    },
  },
  {
    // core must stay pure: no Phaser, no DOM/browser access.
    files: ['src/core/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'phaser',
            '**/scenes/*',
            '**/render/*',
            '**/platform/*',
            '**/fx/*',
            '**/audio/*',
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.ts', '*.config.js'],
    languageOptions: { globals: globals.node },
  },
);
