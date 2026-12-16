import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import { PermissionsAndroid, Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

export const CUTFIT_ALBUM_NAME = 'CutFit';

export function getGalleryFolderLabel(): string {
  return Platform.OS === 'android'
    ? 'Internal Storage / DCIM / CutFit'
    : 'Photos App → CutFit Album';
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
