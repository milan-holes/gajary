import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Common rules for the whole project. Layout (line length, spaces) is left to the writer; these rules look for mistakes. */
export default tseslint.config(
  { ignores: ['dist/', 'public/', 'raw/', 'references/', 'wiki/', 'node_modules/', '.agents/', '.claude/'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: { allowDefaultProject: ['*.config.ts'] }, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unnecessary-condition': 'off',
      // `x!` is used where the map data guarantees a value
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
    },
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
    rules: { 'no-console': ['error', { allow: ['warn', 'error', 'info'] }] },
  },
  { files: ['**/*.{js,mjs}', 'pwa/**/*.ts', 'server/**/*.ts', 'api/**/*.ts', '*.config.ts'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  { files: ['pwa/service-worker.js'], languageOptions: { globals: globals.serviceworker } },
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      'object-shorthand': 'error',
      'no-self-compare': 'error',
      'no-template-curly-in-string': 'error',
      'no-unreachable-loop': 'error',
      'default-case-last': 'error',
      'no-eval': 'error',
      'no-alert': 'error',
    },
  },
);
