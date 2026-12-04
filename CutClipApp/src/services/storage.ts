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

  const apiLevel = Number(Platform.Version);
  if (apiLevel >= 33) {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
    );
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error('Video media permission is required to save to CutFit Gallery.');
    }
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
