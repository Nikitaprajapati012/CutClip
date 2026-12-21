import {
  DeviceEventEmitter,
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';

export interface PickedAudioResult {
  uri: string;
  name: string;
  durationSec: number;
}

export interface OrderedPickedVideo {
  uri: string;
  fileName: string;
  type: string;
  duration?: number;
  width?: number;
  height?: number;
  selectionOrder?: number;
}

export type MediaFilterType = 'all' | 'video' | 'photo';

export interface DeviceMediaItem {
  uri: string;
  fileName: string;
  type: string;
  mediaKind: 'video' | 'photo';
  duration: number;
  width?: number;
  height?: number;
  dateModified?: number;
}

interface CutFitAudioNativeInterface {
  requestMicPermission?(): Promise<boolean>;
  queryDeviceMedia?(mediaFilter: MediaFilterType, limit: number): Promise<DeviceMediaItem[]>;
  pickOrderedVideos?(source: 'library' | 'folder', mediaFilter?: MediaFilterType): Promise<OrderedPickedVideo[]>;
  pickLocalAudio(): Promise<PickedAudioResult>;
  startLiveRecording(): Promise<{ uri: string; name: string }>;
  stopLiveRecording(): Promise<PickedAudioResult>;
  getRecordingAmplitude(): Promise<number>;
  playSoundUri(uri: string, volume: number): Promise<boolean>;
  setPreviewVolume?(volume: number): Promise<boolean>;
  stopPreviewSound(): Promise<boolean>;
  addListener?(eventName: string): void;
  removeListeners?(count: number): void;
}

function getNativeAudio(): CutFitAudioNativeInterface | undefined {
  return NativeModules.CutFitAudio as CutFitAudioNativeInterface | undefined;
}

export function hasNativeAudioModule(): boolean {
  const mod = getNativeAudio();
  return Boolean(mod && typeof mod.pickLocalAudio === 'function');
}

export function hasNativeMediaBrowser(): boolean {
  const mod = getNativeAudio();
  return Boolean(mod && typeof mod.queryDeviceMedia === 'function');
}

export async function queryDeviceMedia(
  mediaFilter: MediaFilterType = 'all',
  limit = 150,
): Promise<DeviceMediaItem[]> {
  const mod = getNativeAudio();
  if (!mod?.queryDeviceMedia) {
    return [];
  }
  return mod.queryDeviceMedia(mediaFilter, limit);
}

export function hasNativeOrderedVideoPicker(): boolean {
  const mod = getNativeAudio();
  return Boolean(mod && typeof mod.pickOrderedVideos === 'function');
}

export async function pickOrderedVideos(
  source: 'library' | 'folder' = 'library',
  mediaFilter: MediaFilterType = 'all',
): Promise<OrderedPickedVideo[]> {
  const mod = getNativeAudio();
  if (!mod?.pickOrderedVideos) {
    throw new Error('Ordered video picker requires an updated Android or iOS native build.');
  }
  const items = await mod.pickOrderedVideos(source, mediaFilter);
  return [...items].sort((a, b) => (a.selectionOrder ?? 0) - (b.selectionOrder ?? 0));
}

export async function ensureMicPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'CutFit Microphone Access',
          message:
            'Allow microphone access to record live voiceover commentary onto your video.',
          buttonPositive: 'Allow',
          buttonNegative: 'Cancel',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }
  const mod = getNativeAudio();
  if (mod?.requestMicPermission) {
    try {
      return await mod.requestMicPermission();
    } catch {
      return false;
    }
  }
  return true;
}

export async function pickLocalAudioFile(): Promise<PickedAudioResult> {
  const mod = getNativeAudio();
  if (!mod?.pickLocalAudio) {
    throw new Error('Local audio picker requires an updated Android or iOS native build.');
  }
  return mod.pickLocalAudio();
}

export async function startMicRecording(): Promise<{ uri: string; name: string } | null> {
  const mod = getNativeAudio();
  if (!mod?.startLiveRecording) {
    return null;
  }
  const allowed = await ensureMicPermission();
  if (!allowed) {
    throw new Error('Microphone permission denied.');
  }
  return mod.startLiveRecording();
}

export async function readMicAmplitude(): Promise<number> {
  const mod = getNativeAudio();
  if (!mod?.getRecordingAmplitude) return 0;
  try {
    return await mod.getRecordingAmplitude();
  } catch {
    return 0;
  }
}

export async function stopMicRecording(): Promise<PickedAudioResult | null> {
  const mod = getNativeAudio();
  if (!mod?.stopLiveRecording) {
    return null;
  }
  return mod.stopLiveRecording();
}

export async function playAuditionSound(uri: string, volume = 0.9): Promise<boolean> {
  const mod = getNativeAudio();
  if (!uri || !mod?.playSoundUri) return false;
  try {
    return await mod.playSoundUri(uri, Math.max(0, Math.min(1, volume)));
  } catch {
    return false;
  }
}

export async function setAuditionVolume(volume: number): Promise<void> {
  const mod = getNativeAudio();
  if (!mod?.setPreviewVolume) return;
  try {
    await mod.setPreviewVolume(Math.max(0, Math.min(1, volume)));
  } catch {
    // No-op
  }
}

export function subscribeAuditionEnded(
  cb: (payload: { uri?: string; error?: boolean }) => void,
): () => void {
  const mod = getNativeAudio();
  if (Platform.OS === 'ios' && mod && typeof mod.addListener === 'function') {
    const emitter = new NativeEventEmitter(
      mod as unknown as ConstructorParameters<typeof NativeEventEmitter>[0],
    );
    const sub = emitter.addListener('CutFitAudioPreviewEnded', cb);
    return () => sub.remove();
  }
  const sub = DeviceEventEmitter.addListener('CutFitAudioPreviewEnded', cb);
  return () => sub.remove();
}

export async function stopAuditionSound(): Promise<void> {
  const mod = getNativeAudio();
  if (!mod?.stopPreviewSound) return;
  try {
    await mod.stopPreviewSound();
  } catch {
    // No-op
  }
}
