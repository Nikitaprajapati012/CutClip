import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import { PermissionsAndroid, Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

export const CUTFIT_ALBUM_NAME = 'CutFit';

export function getGalleryFolderLabel(): string {
  return Platform.OS === 'android'
    ? 'Internal Storage / DCIM / CutFit'
    : 'Photos App → CutFit Album';
}

export async function ensureMediaReadWritePermissions(
  mediaFilter: 'all' | 'video' | 'photo' = 'all',
): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
  if (gProcess?.env?.JEST_WORKER_ID) return true;

  const apiLevel = Number(Platform.Version);
  try {
    if (apiLevel >= 33) {
      const perms: Array<(typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS]> = [];
      if (mediaFilter === 'all' || mediaFilter === 'video') {
        perms.push(PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO);
      }
      if (mediaFilter === 'all' || mediaFilter === 'photo') {
        perms.push(PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES);
      }
      const visualSelected = (PermissionsAndroid.PERMISSIONS as Record<string, string>)
        .READ_MEDIA_VISUAL_USER_SELECTED;
      if (apiLevel >= 34 && visualSelected) {
        perms.push(visualSelected as (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS]);
      }
      const results = await PermissionsAndroid.requestMultiple(perms);
      const anyGranted = Object.values(results).some(
        r => r === PermissionsAndroid.RESULTS.GRANTED,
      );
      return anyGranted;
    }

    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
      PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
    ]);
    return (
      results[PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE] ===
        PermissionsAndroid.RESULTS.GRANTED &&
      results[PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE] ===
        PermissionsAndroid.RESULTS.GRANTED
    );
  } catch {
    return false;
  }
}

async function ensureAndroidGalleryPermission(): Promise<void> {
  if (Platform.OS !== 'android') return;

  // Android 10+ (API 29+) saves exported MP4s to DCIM/CutFit via scoped MediaStore without broad gallery read permissions.
  const apiLevel = Number(Platform.Version);
  if (apiLevel >= 29) {
    return;
  }

  const writeGranted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
  );
  if (writeGranted !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Storage permission is required to save exports to DCIM/CutFit.');
  }
}

export async function saveVideoToCutFitGallery(
  videoUrl: string,
  filename: string,
): Promise<{ galleryUri: string; displayPath: string }> {
  await ensureAndroidGalleryPermission();

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cacheDir = ReactNativeBlobUtil.fs?.dirs?.CacheDir;
  const downloadConfig = cacheDir
    ? { path: `${cacheDir}/${safeFilename}` }
    : { fileCache: true, appendExt: 'mp4' };

  const res = await ReactNativeBlobUtil.config(downloadConfig).fetch('GET', videoUrl);

  const localPath = res.path();
  if (!localPath) {
    throw new Error('Failed to download exported video to local cache.');
  }
  const fileUri: string = localPath.startsWith('file://') ? localPath : `file://${localPath}`;

  try {
    const saved = await CameraRoll.saveAsset(fileUri, {
      type: 'video',
      album: CUTFIT_ALBUM_NAME,
    });
    const displayPath =
      Platform.OS === 'android'
        ? `DCIM/CutFit/${safeFilename}`
        : `Photos/CutFit/${safeFilename}`;
    return {
      galleryUri: saved.node.image.uri || fileUri,
      displayPath,
    };
  } finally {
    await ReactNativeBlobUtil.fs.unlink(localPath).catch(() => undefined);
  }
}

export async function saveImageToCutFitGallery(
  imageUrl: string,
  filename: string,
): Promise<{ galleryUri: string; displayPath: string }> {
  await ensureAndroidGalleryPermission();

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cacheDir = ReactNativeBlobUtil.fs?.dirs?.CacheDir;
  const downloadConfig = cacheDir
    ? { path: `${cacheDir}/${safeFilename}` }
    : { fileCache: true, appendExt: 'jpg' };

  const res = await ReactNativeBlobUtil.config(downloadConfig).fetch('GET', imageUrl);
  const localPath = res.path();
  if (!localPath) {
    throw new Error('Failed to capture video frame image.');
  }
  const fileUri: string = localPath.startsWith('file://') ? localPath : `file://${localPath}`;

  try {
    const saved = await CameraRoll.saveAsset(fileUri, {
      type: 'photo',
      album: CUTFIT_ALBUM_NAME,
    });
    const displayPath =
      Platform.OS === 'android'
        ? `Pictures/CutFit/${safeFilename}`
        : `Photos/CutFit/${safeFilename}`;
    return {
      galleryUri: saved.node.image.uri || fileUri,
      displayPath,
    };
  } finally {
    await ReactNativeBlobUtil.fs.unlink(localPath).catch(() => undefined);
  }
}
