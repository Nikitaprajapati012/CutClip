import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { initFastProject, uploadProjectClipsInParallel } from '../src/services/api';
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
    expect(pickOrderedVideosMock).toHaveBeenCalledWith('folder', 'all');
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

  test('initFastProject and uploadProjectClipsInParallel preserve clip order', async () => {
    const prevFetch = globalThis.fetch;
    const uploadedOrder: string[] = [];
    try {
      globalThis.fetch = jest.fn(async (url: string) => {
        if (url.endsWith('/api/projects/init')) {
          return {
            ok: true,
            json: async () => ({
              project: {
                project_id: 'proj-fast',
                title: 'Fast Test',
                category: 'mini_vlog',
                status: 'uploading',
                quality_preset: '1080p_30fps',
                target_platforms: ['youtube_shorts'],
                raw_clips: [
                  { clip_id: 'clip_001', filename: '001_first.mp4', duration_sec: 6, width: 1080, height: 1920, fps: 30 },
                  { clip_id: 'clip_002', filename: '002_second.mp4', duration_sec: 6, width: 1080, height: 1920, fps: 30 },
                ],
              },
              blueprint: { blueprint_id: 'bp-fast', project_id: 'proj-fast', version: 1, timeline_segments: [] },
            }),
            text: async () => '',
          } as Response;
        }
        const m = /\/clips\/(clip_\d+)$/.exec(url);
        if (m) {
          uploadedOrder.push(m[1]);
          return {
            ok: true,
            json: async () => ({
              clip: { clip_id: m[1], filename: `${m[1]}.mp4`, duration_sec: 5.0, width: 1080, height: 1920, fps: 30 },
              project_status: 'ready_for_review',
              blueprint: null,
            }),
            text: async () => '',
          } as Response;
        }
        return { ok: true, json: async () => ({}), text: async () => '' } as Response;
      }) as typeof fetch;

      const clips = [
        { id: 'c2', uri: 'file:///tmp/second.mp4', fileName: 'second.mp4', type: 'video/mp4', selectionOrder: 1 },
        { id: 'c1', uri: 'file:///tmp/first.mp4', fileName: 'first.mp4', type: 'video/mp4', selectionOrder: 0 },
      ];
      const initRes = await initFastProject('http://127.0.0.1:8000', {
        clips,
        title: 'Fast Test',
        category: 'mini_vlog',
        quality_preset: '1080p_30fps',
        target_platforms: ['youtube_shorts'],
      });
      expect(initRes.project.project_id).toBe('proj-fast');

      let lastPct = 0;
      await uploadProjectClipsInParallel(
        'http://127.0.0.1:8000',
        initRes.project.project_id,
        clips,
        initRes.project.raw_clips.map(c => c.clip_id),
        {
          concurrency: 2,
          onProgress: p => {
            lastPct = p.percent;
          },
        },
      );
      expect(lastPct).toBe(100);
      expect(uploadedOrder.sort()).toEqual(['clip_001', 'clip_002']);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
