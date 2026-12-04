module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|react-native-safe-area-context|react-native-video|react-native-image-picker|react-native-svg|@react-native-camera-roll/camera-roll|react-native-blob-util)/)',
  ],
};
