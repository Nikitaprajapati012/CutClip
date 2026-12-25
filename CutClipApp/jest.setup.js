/* eslint-env jest */
/* global globalThis */
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
  launchCamera: jest.fn(async () => ({ didCancel: true })),
}));

jest.mock('react-native-video', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockVideo(props: Record<string, unknown>) {
    return React.createElement(View, { testID: 'mock-video-player', ...props });
  };
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockSvg = (props: Record<string, unknown>) => React.createElement(View, props);
  return {
    __esModule: true,
    default: MockSvg,
    Svg: MockSvg,
    SvgUri: MockSvg,
    Defs: MockSvg,
    LinearGradient: MockSvg,
    RadialGradient: MockSvg,
    Stop: MockSvg,
    Rect: MockSvg,
    Circle: MockSvg,
    Path: MockSvg,
    Polygon: MockSvg,
    Polyline: MockSvg,
    Line: MockSvg,
    Text: MockSvg,
    TSpan: MockSvg,
  };
});

globalThis.fetch = jest.fn(async () => ({
  ok: true,
  json: async () => ({ projects: [] }),
  text: async () => '',
}));

jest.mock('lottie-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockLottieView(props: Record<string, unknown>) {
    return React.createElement(View, { testID: props.testID || 'mock-lottie-view', ...props });
  };
});

jest.mock('@react-native-camera-roll/camera-roll', () => ({
  CameraRoll: {
    saveAsset: jest.fn(async (uri: string) => ({
      node: { image: { uri } },
    })),
  },
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    config: jest.fn(() => ({
      fetch: jest.fn(async () => ({
        path: () => '/tmp/cutfit_export.mp4',
      })),
    })),
    fs: {
      unlink: jest.fn(async () => undefined),
    },
  },
}));
