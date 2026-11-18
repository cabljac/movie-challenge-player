import AsyncStorage from '@react-native-async-storage/async-storage';

import { type Config, normalise } from './config';

const STORAGE_KEY = 'wtf-player-config-v1';

/** Load the saved config, repaired; defaults when missing or unreadable. */
export async function loadConfig(): Promise<Config> {
  try {
    const s = await AsyncStorage.getItem(STORAGE_KEY);
    return normalise(s ? JSON.parse(s) : null);
  } catch {
    return normalise(null);
  }
}

/** Persist the config. Failures are ignored: the in-memory config still works. */
export function saveConfig(c: Config): void {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(c)).catch(() => {});
}
