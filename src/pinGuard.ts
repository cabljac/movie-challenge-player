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

function persist(): void {
  AsyncStorage.setItem(LOCK_KEY, JSON.stringify(state)).catch(() => {});
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Restore the fail count and lockout saved by an earlier run. Also reads the old bare-number format. */
export async function loadPinLock(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LOCK_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null) {
      const saved = parsed as Record<string, unknown>;
      state.fails = count(saved.fails);
      state.lockedUntil = count(saved.lockedUntil);
    } else {
      state.lockedUntil = count(parsed);
    }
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
    if (state.fails > 0) {
      state.fails = 0;
      persist();
    }
    return { kind: 'ok' };
  }
  state.fails += 1;
  if (state.fails >= MAX_TRIES) {
    state.fails = 0;
    state.lockedUntil = now + LOCK_MS;
    persist();
    return { kind: 'locked', justLocked: true, seconds: LOCK_MS / 1000 };
  }
  persist();
  return { kind: 'wrong' };
}

/** Test-only: reset in-memory guard state. */
export function resetPinGuardForTests(): void {
  state.fails = 0;
  state.lockedUntil = 0;
}
