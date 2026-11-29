import tseslint from 'typescript-eslint';
export default tseslint.config(
  { ignores: ['dist/**', 'tmp/**', 'node_modules/**', '.angular/**', 'docs/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['@angular/*'] }],
    },
  },
);
