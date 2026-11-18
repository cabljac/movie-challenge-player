import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';

import { fileExists, importFile, removeFile } from '../../src/files';

async function makeSource(name = 'picked.mp4'): Promise<File> {
  const source = new File(Paths.cache, name);
  source.create({ overwrite: true });
  await source.write('bytes');
  return source;
}

function pick(uri: string, name?: string) {
  jest.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValue({
    canceled: false,
    assets: [{ uri, name: name as string, lastModified: 0 }],
  });
}

test('importFile waits for the async move before checking the destination', async () => {
  const source = new File(Paths.cache, 'picked.mp4');
  source.create();
  await source.write('video-bytes');
  jest.spyOn(DocumentPicker, 'getDocumentAsync').mockResolvedValue({
    canceled: false,
    assets: [{ uri: source.uri, name: 'picked.mp4', lastModified: 0 }],
  });
  // On device, move() resolves after the file lands; the jest mock lands it synchronously.
  jest.spyOn(File.prototype, 'move').mockImplementation(function (this: File, dest) {
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        this.moveSync(dest);
        resolve();
      }, 10),
    );
  });

  const file = await importFile('video/*');

  expect(file?.name).toBe('picked.mp4');
  expect(new File(file!.uri).exists).toBe(true);
});

describe('importFile', () => {
  test('returns null when the picker is cancelled', async () => {
    jest
      .spyOn(DocumentPicker, 'getDocumentAsync')
      .mockResolvedValue({ canceled: true, assets: null });
    expect(await importFile('video/*')).toBeNull();
  });

  test('copies into the videos folder with a sanitised, timestamped name', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1234);
    const source = await makeSource();
    pick(source.uri, 'my movie (1).mp4');

    const file = await importFile('video/*');

    expect(file?.name).toBe('my movie (1).mp4');
    expect(file?.uri).toContain('/videos/1234-my_movie__1_.mp4');
    expect(new File(file!.uri).exists).toBe(true);
    expect(source.exists).toBe(false);
  });

  test('falls back to video.mp4 when the asset has no name', async () => {
    const source = await makeSource();
    pick(source.uri);
    const file = await importFile('video/*');
    expect(file?.name).toBe('video.mp4');
  });

  test('falls back to logo.png for images with no name', async () => {
    const source = await makeSource('logo-src.png');
    pick(source.uri);
    const file = await importFile('image/*');
    expect(file?.name).toBe('logo.png');
  });

  test('rejects when the move fails', async () => {
    const source = await makeSource();
    pick(source.uri, 'a.mp4');
    jest.spyOn(File.prototype, 'move').mockRejectedValue(new Error('disk full'));
    await expect(importFile('video/*')).rejects.toThrow('disk full');
  });

  test('names the video in the error when a video does not land', async () => {
    const source = await makeSource();
    pick(source.uri, 'a.mp4');
    jest.spyOn(File.prototype, 'move').mockResolvedValue(undefined);
    await expect(importFile('video/*')).rejects.toThrow('The video could not be copied');
  });

  test('names the logo in the error when an image does not land', async () => {
    const source = await makeSource('l.png');
    pick(source.uri, 'l.png');
    jest.spyOn(File.prototype, 'move').mockResolvedValue(undefined);
    await expect(importFile('image/*')).rejects.toThrow('The logo could not be copied');
  });
});

describe('removeFile', () => {
  test('deletes an existing file', async () => {
    const f = await makeSource('rm.mp4');
    removeFile({ uri: f.uri, name: 'rm.mp4' });
    expect(f.exists).toBe(false);
  });

  test('ignores null, undefined, empty uri and missing files', () => {
    expect(() => removeFile(null)).not.toThrow();
    expect(() => removeFile(undefined)).not.toThrow();
    expect(() => removeFile({ uri: '', name: 'x' })).not.toThrow();
    expect(() =>
      removeFile({ uri: new File(Paths.cache, 'nope.mp4').uri, name: 'x' }),
    ).not.toThrow();
  });

  test('swallows delete errors', async () => {
    const f = await makeSource('err.mp4');
    jest.spyOn(File.prototype, 'delete').mockImplementation(() => {
      throw new Error('locked');
    });
    expect(() => removeFile({ uri: f.uri, name: 'err.mp4' })).not.toThrow();
  });
});

describe('fileExists', () => {
  test('is true for a file on disk', async () => {
    const f = await makeSource('here.mp4');
    expect(fileExists({ uri: f.uri, name: 'here.mp4' })).toBe(true);
  });

  test('is false for missing, null and empty', () => {
    expect(fileExists({ uri: new File(Paths.cache, 'gone.mp4').uri, name: 'x' })).toBe(false);
    expect(fileExists(null)).toBe(false);
    expect(fileExists({ uri: '', name: 'x' })).toBe(false);
  });

  test('is false when the check throws', () => {
    jest.spyOn(File.prototype, 'exists', 'get').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(fileExists({ uri: 'file:///x.mp4', name: 'x' })).toBe(false);
  });
});
