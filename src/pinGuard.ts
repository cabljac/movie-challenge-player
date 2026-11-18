import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCK_KEY = 'wtf-player-pin-lock';

/** Wrong PINs allowed before a lockout. */
export const MAX_TRIES = 5;

/** Lockout length. */
export const LOCK_MS = 60 * 1000;

/** Outcome of one PIN attempt. */
export type PinResult =
  { kind: 'ok' } | { kind: 'wrong' } | { kind: 'locked'; justLocked: boolean; seconds: number };

// Shared by every PIN prompt so closing and reopening doesn't reset the count.
const state = { fails: 0, lockedUntil: 0 };

/** Restore a lockout saved by an earlier run. */
export async function loadPinLock(): Promise<void> {
  try {
    state.lockedUntil = Number(await AsyncStorage.getItem(LOCK_KEY)) || 0;
  } catch {}
}

/** Check an entered PIN against the accepted PINs, applying the lockout rules. */
export function checkPin(entered: string, pins: string[], now = Date.now()): PinResult {
  const wait = Math.ceil((state.lockedUntil - now) / 1000);
  // A wait longer than LOCK_MS means the tablet clock moved back; don't lock forever.
  if (wait > 0 && wait <= LOCK_MS / 1000) {
    return { kind: 'locked', justLocked: false, seconds: wait };
  }
  if (entered && pins.filter(Boolean).includes(entered)) {
    state.fails = 0;
    return { kind: 'ok' };
  }
  state.fails += 1;
  if (state.fails >= MAX_TRIES) {
    state.fails = 0;
    state.lockedUntil = now + LOCK_MS;
    AsyncStorage.setItem(LOCK_KEY, String(state.lockedUntil)).catch(() => {});
    return { kind: 'locked', justLocked: true, seconds: LOCK_MS / 1000 };
  }
  return { kind: 'wrong' };
}

/** Test-only: reset in-memory guard state. */
export function resetPinGuardForTests(): void {
  state.fails = 0;
  state.lockedUntil = 0;
}
