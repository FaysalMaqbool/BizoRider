// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  root: true,
  extends: ['expo'],
  ignorePatterns: [
    '/android',
    '/ios',
    '/build',
    '/dist',
    '/coverage',
    '/node_modules',
    '/.expo',
  ],
  settings: {
    'import/resolver': {
      typescript: {project: './tsconfig.json'},
    },
  },
  overrides: [
    {
      files: ['__tests__/**', 'jest.setup.js', '**/*.test.{ts,tsx}'],
      env: {jest: true},
    },
  ],
};
