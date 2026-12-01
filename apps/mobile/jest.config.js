// Spec 008 T012: the app's unit tests (Jest with the jest-expo preset). Engine tests stay in Vitest.
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|@pizza/.*)',
  ],
};
