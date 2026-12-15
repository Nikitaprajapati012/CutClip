import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  ensureMicPermission,
  hasNativeAudioModule,
  hasNativeOrderedVideoPicker,
  pickLocalAudioFile,
  pickOrderedVideos,
  playAuditionSound,
  readMicAmplitude,
  setAuditionVolume,
  startMicRecording,
  stopAuditionSound,
  stopMicRecording,
  subscribeAuditionEnded,
} from '../src/services/audioBridge';

describe('audioBridge cross-platform Android & iOS parity', () => {
  const originalOs = Platform.OS;
  const originalCutFitAudio = NativeModules.CutFitAudio;

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOs;
    NativeModules.CutFitAudio = originalCutFitAudio;
    jest.restoreAllMocks();
  });

  test('pickOrderedVideos preserves selectionOrder for unlimited clips', async () => {
    (Platform as { OS: string }).OS = 'ios';
    const pickOrderedVideosMock = jest.fn(async () => [
      { uri: 'file:///tmp/z.mp4', fileName: 'z.mp4', type: 'video/mp4', selectionOrder: 2 },
      { uri: 'file:///tmp/a.mp4', fileName: 'a.mp4', type: 'video/mp4', selectionOrder: 0 },
      { uri: 'file:///tmp/m.mp4', fileName: 'm.mp4', type: 'video/mp4', selectionOrder: 1 },
    ]);
    NativeModules.CutFitAudio = {
      pickLocalAudio: jest.fn(),
      pickOrderedVideos: pickOrderedVideosMock,
    };

    expect(hasNativeOrderedVideoPicker()).toBe(true);
    const ordered = await pickOrderedVideos('folder');
    expect(pickOrderedVideosMock).toHaveBeenCalledWith('folder');
    expect(ordered.map(c => c.fileName)).toEqual(['a.mp4', 'm.mp4', 'z.mp4']);
  });

  test('requests mic permission and bridges audio methods on iOS', async () => {
    (Platform as { OS: string }).OS = 'ios';
    const requestMicPermission = jest.fn(async () => true);
    const pickLocalAudio = jest.fn(async () => ({
      uri: 'file:///tmp/track.m4a',
      name: 'track.m4a',
      durationSec: 12.4,
    }));
    const startLiveRecording = jest.fn(async () => ({
      uri: 'file:///tmp/vo.m4a',
      name: 'vo.m4a',
    }));
    const stopLiveRecording = jest.fn(async () => ({
      uri: 'file:///tmp/vo.m4a',
      name: 'vo.m4a',
      durationSec: 3.2,
    }));
    const getRecordingAmplitude = jest.fn(async () => 0.64);
    const playSoundUri = jest.fn(async () => true);
    const setPreviewVolume = jest.fn(async () => true);
    const stopPreviewSound = jest.fn(async () => true);

    NativeModules.CutFitAudio = {
      requestMicPermission,
      pickLocalAudio,
      startLiveRecording,
      stopLiveRecording,
      getRecordingAmplitude,
      playSoundUri,
      setPreviewVolume,
      stopPreviewSound,
      addListener: jest.fn(),
      removeListeners: jest.fn(),
    };

    expect(hasNativeAudioModule()).toBe(true);
    await expect(ensureMicPermission()).resolves.toBe(true);
    expect(requestMicPermission).toHaveBeenCalledTimes(1);

    const picked = await pickLocalAudioFile();
    expect(picked.name).toBe('track.m4a');

    const started = await startMicRecording();
    expect(started?.name).toBe('vo.m4a');
    await expect(readMicAmplitude()).resolves.toBe(0.64);
    const stopped = await stopMicRecording();
    expect(stopped?.durationSec).toBe(3.2);

    await expect(playAuditionSound('http://127.0.0.1:8000/api/audio/sfx/whoosh.wav', 0.8)).resolves.toBe(true);
    await setAuditionVolume(0.5);
    await stopAuditionSound();
    expect(playSoundUri).toHaveBeenCalledWith('http://127.0.0.1:8000/api/audio/sfx/whoosh.wav', 0.8);
    expect(setPreviewVolume).toHaveBeenCalledWith(0.5);
    expect(stopPreviewSound).toHaveBeenCalledTimes(1);

    const unsub = subscribeAuditionEnded(() => {});
    expect(typeof unsub).toBe('function');
    unsub();
  });

  test('requests RECORD_AUDIO permission on Android', async () => {
    (Platform as { OS: string }).OS = 'android';
    const spy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    await expect(ensureMicPermission()).resolves.toBe(true);
    expect(spy).toHaveBeenCalledWith(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      expect.any(Object),
    );
  });
});
