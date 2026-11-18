import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCK_KEY = 'wtf-player-pin-lock';

/** Wrong PINs allowed before a lockout. */
export const MAX_TRIES = 5;

/** Lockout length. */
export const LOCK_MS = 60 * 1000;

/** A fail count older than this is forgotten. */
export const FAIL_DECAY_MS = 15 * 60 * 1000;

/** Outcome of one PIN attempt. */
export type PinResult =
  { kind: 'ok' } | { kind: 'wrong' } | { kind: 'locked'; justLocked: boolean; seconds: number };

// Shared by every PIN prompt so closing and reopening doesn't reset the count.
const state = { fails: 0, lockedUntil: 0, lastFailAt: 0 };

function persist(): void {
  AsyncStorage.setItem(LOCK_KEY, JSON.stringify(state)).catch(() => {});
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

const isStale = (lastFailAt: number, now: number) =>
  now < lastFailAt || now - lastFailAt > FAIL_DECAY_MS;

function decay(now: number): void {
  if (state.fails > 0 && isStale(state.lastFailAt, now)) state.fails = 0;
}

/**
 * Restore the fail count and lockout saved by an earlier run, merging with any
 * attempts already made. Also reads the old bare-number format. A saved count
 * without `lastFailAt` is treated as stale.
 */
export async function loadPinLock(now = Date.now()): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LOCK_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    let fails = 0;
    let lockedUntil = 0;
    let lastFailAt = 0;
    if (typeof parsed === 'object' && parsed !== null) {
      const saved = parsed as Record<string, unknown>;
      lockedUntil = count(saved.lockedUntil);
      lastFailAt = count(saved.lastFailAt);
      fails = lastFailAt && !isStale(lastFailAt, now) ? count(saved.fails) : 0;
    } else {
      lockedUntil = count(parsed);
    }
    decay(now);
    state.lockedUntil = Math.max(state.lockedUntil, lockedUntil);
    if (fails > state.fails) {
      state.fails = fails;
      state.lastFailAt = lastFailAt;
    }
  } catch {}
}

/** Check an entered PIN against the accepted PINs, applying the lockout rules. */
export function checkPin(entered: string, pins: string[], now = Date.now()): PinResult {
  decay(now);
  const wait = Math.ceil((state.lockedUntil - now) / 1000);
  // A wait longer than LOCK_MS means the tablet clock moved back; don't lock forever.
  if (wait > 0 && wait <= LOCK_MS / 1000) {
    return { kind: 'locked', justLocked: false, seconds: wait };
  }
  if (entered && pins.filter(Boolean).includes(entered)) {
    if (state.fails > 0) {
      state.fails = 0;
      state.lastFailAt = 0;
      persist();
    }
    return { kind: 'ok' };
  }
  state.fails += 1;
  state.lastFailAt = now;
  if (state.fails >= MAX_TRIES) {
    state.fails = 0;
    state.lastFailAt = 0;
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
  state.lastFailAt = 0;
}
