import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';

import { importFile } from '../../src/files';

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
