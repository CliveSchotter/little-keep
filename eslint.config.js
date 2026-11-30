// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/**',
      'android/**',
      'ios/**',
      'coverage/**',
      '.expo/**',
      'web-build/**',
      // Playwright recorder; not on the expo lint path and playwright is not a package.json dep.
      'qa/**',
    ],
  },
  {
    // Existing UI issues on main. Listed in the PR body; do not mass-fix in this PR.
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]);
