import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_CONFIG } from '../../src/config';
import { loadConfig, saveConfig } from '../../src/storage';

const KEY = 'wtf-player-config-v1';

test('loadConfig returns defaults when nothing is saved', async () => {
  expect(await loadConfig()).toEqual(DEFAULT_CONFIG);
});

test('saveConfig then loadConfig round-trips', async () => {
  const config = { ...DEFAULT_CONFIG, title: 'Saved', pin: '9876', accent: '#112233' };
  saveConfig(config);
  await expect(loadConfig()).resolves.toEqual(config);
});

test('loadConfig falls back to defaults on corrupt JSON', async () => {
  await AsyncStorage.setItem(KEY, '{not json');
  expect(await loadConfig()).toEqual(DEFAULT_CONFIG);
});

test('loadConfig falls back to defaults when storage throws', async () => {
  jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('boom'));
  expect(await loadConfig()).toEqual(DEFAULT_CONFIG);
});

test('loadConfig repairs a saved config with bad fields', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ pin: '1', accent: 'x', title: 'Kept' }));
  const c = await loadConfig();
  expect(c.title).toBe('Kept');
  expect(c.pin).toBe(DEFAULT_CONFIG.pin);
  expect(c.accent).toBe(DEFAULT_CONFIG.accent);
});

test('saveConfig ignores storage failures', () => {
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('full'));
  expect(() => saveConfig(DEFAULT_CONFIG)).not.toThrow();
});
