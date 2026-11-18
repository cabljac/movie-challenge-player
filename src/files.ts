import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import type { StoredFile } from './config';

/**
 * Pick a file and move it into the app's private storage so it survives
 * restarts and plays without the original. Resolves null if cancelled.
 */
export async function importFile(type: string): Promise<StoredFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const dir = new Directory(Paths.document, 'videos');
  if (!dir.exists) dir.create();
  const isImage = type.startsWith('image');
  const name = asset.name || (isImage ? 'logo.png' : 'video.mp4');
  const safeName = `${Date.now()}-${name.replace(/[^\w.-]/g, '_')}`;
  const dest = new File(dir, safeName);
  await new File(asset.uri).move(dest);
  if (!dest.exists) {
    throw new Error(`The ${isImage ? 'logo' : 'video'} could not be copied into the app.`);
  }
  return { uri: dest.uri, name };
}

/** Delete an imported file; missing files and errors are ignored. */
export function removeFile(file: StoredFile | null | undefined): void {
  if (!file?.uri) return;
  try {
    const f = new File(file.uri);
    if (f.exists) f.delete();
  } catch {}
}

/** True when the imported file is still on disk. */
export function fileExists(file: StoredFile | null | undefined): file is StoredFile {
  try {
    return !!file?.uri && new File(file.uri).exists;
  } catch {
    return false;
  }
}
