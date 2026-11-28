const path = require('node:path');

/**
 * msw 2.x pulls in a few ESM-only helpers (`rettime` and `@open-draft/*` ship `.mjs`,
 * `until-async` is `type: module`). Babel compiles them to CommonJS like other allowlisted
 * node_modules.
 */
const ESM_ONLY_TEST_DEPS = ['rettime', 'until-async', '@open-draft'];

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  rootDir: __dirname,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // Full `renderRouter('./app')` flows walk several screens; 5s is too tight when suites run in
  // parallel on a loaded machine.
  testTimeout: 20_000,
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.{ts,tsx}', '<rootDir>/src/**/*.spec.{ts,tsx}'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'node'],
  transform: {
    '\\.mjs$': require.resolve('babel-jest', { paths: [require.resolve('jest-expo')] }),
  },
  moduleNameMapper: {
    '^react$': require.resolve('react'),
    '^react/jsx-runtime$': require.resolve('react/jsx-runtime'),
    '^react/jsx-dev-runtime$': require.resolve('react/jsx-dev-runtime'),
    '^@extroly/contracts$': path.resolve(__dirname, '../../packages/contracts/src/index.ts'),
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transformIgnorePatterns: [
    `node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?|@expo-google-fonts|react-navigation|@react-navigation|standard-navigation|@rnmapbox|@tanstack/react-query|zustand|${ESM_ONLY_TEST_DEPS.join('|')}))`,
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
};
