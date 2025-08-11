// @ts-check
import js from '@eslint/js'
import globals from 'globals'

export default [
  {
    files: ['**/*.js'],
    ignores: ['node_modules/**', 'public/**/vendor/**'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['error'] }],
    },
  },
]