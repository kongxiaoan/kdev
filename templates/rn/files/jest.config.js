// Only `*.test.ts(x)` files are tests, so helpers such as `__tests__/**/fakes/` are not run as tests.
module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
};
