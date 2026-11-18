import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  FAIL_DECAY_MS,
  LOCK_MS,
  MAX_TRIES,
  checkPin,
  loadPinLock,
  resetPinGuardForTests,
} from '../../src/pinGuard';

const LOCK_KEY = 'wtf-player-pin-lock';
const PINS = ['1234', '9999'];
const T0 = 1_000_000;

function failTimes(n: number, now = T0) {
  for (let i = 0; i < n; i++) checkPin('0000', PINS, now);
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

beforeEach(() => {
  resetPinGuardForTests();
});

describe('checkPin', () => {
  test('accepts any configured PIN', () => {
    expect(checkPin('1234', PINS, T0)).toEqual({ kind: 'ok' });
    expect(checkPin('9999', PINS, T0)).toEqual({ kind: 'ok' });
  });

  test('wrong PIN is reported as wrong', () => {
    expect(checkPin('0000', PINS, T0)).toEqual({ kind: 'wrong' });
  });

  test('correct PIN resets the fail count', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('1234', PINS, T0).kind).toBe('ok');
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('the 5th wrong try locks with justLocked', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0)).toEqual({
      kind: 'locked',
      justLocked: true,
      seconds: LOCK_MS / 1000,
    });
  });

  test('attempts during lockout return remaining seconds and do not count', () => {
    failTimes(MAX_TRIES);
    expect(checkPin('1234', PINS, T0 + 10_000)).toEqual({
      kind: 'locked',
      justLocked: false,
      seconds: 50,
    });
    expect(checkPin('0000', PINS, T0 + 59_000)).toEqual({
      kind: 'locked',
      justLocked: false,
      seconds: 1,
    });
    expect(checkPin('0000', PINS, T0 + LOCK_MS)).toEqual({ kind: 'wrong' });
  });

  test('works again after the lockout passes', () => {
    failTimes(MAX_TRIES);
    expect(checkPin('1234', PINS, T0 + LOCK_MS)).toEqual({ kind: 'ok' });
  });

  test('fail count restarts after a lockout', () => {
    failTimes(MAX_TRIES);
    const later = T0 + LOCK_MS;
    failTimes(MAX_TRIES - 1, later);
    expect(checkPin('0000', PINS, later).kind).toBe('locked');
  });

  test('a lockout far in the future (clock moved back) is ignored', () => {
    failTimes(MAX_TRIES);
    expect(checkPin('1234', PINS, T0 - 10 * LOCK_MS)).toEqual({ kind: 'ok' });
  });

  test('empty approval PIN never matches an empty entry', () => {
    expect(checkPin('', ['1234', ''], T0)).toEqual({ kind: 'wrong' });
  });

  test('empty entry never matches', () => {
    expect(checkPin('', PINS, T0)).toEqual({ kind: 'wrong' });
  });

  test('empty entry still counts as a fail', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('', PINS, T0).kind).toBe('locked');
  });
});

describe('fail count decay', () => {
  test('a count exactly FAIL_DECAY_MS old still counts', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0 + FAIL_DECAY_MS).kind).toBe('locked');
  });

  test('a count older than FAIL_DECAY_MS is forgotten', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0 + FAIL_DECAY_MS + 1)).toEqual({ kind: 'wrong' });
  });

  test('a count from the future is forgotten after the clock moves back', () => {
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0 - 24 * 60 * 60 * 1000)).toEqual({ kind: 'wrong' });
  });

  test('each fail refreshes the decay window', () => {
    failTimes(MAX_TRIES - 2);
    checkPin('0000', PINS, T0 + FAIL_DECAY_MS);
    expect(checkPin('0000', PINS, T0 + 2 * FAIL_DECAY_MS).kind).toBe('locked');
  });

  test('a stored stale count is dropped on load', async () => {
    failTimes(MAX_TRIES - 1);
    await flush();
    resetPinGuardForTests();
    await loadPinLock(T0 + FAIL_DECAY_MS + 1);
    expect(checkPin('0000', PINS, T0 + FAIL_DECAY_MS + 1)).toEqual({ kind: 'wrong' });
  });

  test('a stored {fails, lockedUntil} without lastFailAt counts as 0 fails', async () => {
    await AsyncStorage.setItem(LOCK_KEY, JSON.stringify({ fails: 4, lockedUntil: 0 }));
    await loadPinLock(T0);
    expect(checkPin('0000', PINS, T0)).toEqual({ kind: 'wrong' });
  });

  test('a stored {fails, lockedUntil} without lastFailAt still keeps the lockout', async () => {
    await AsyncStorage.setItem(LOCK_KEY, JSON.stringify({ fails: 4, lockedUntil: T0 + 30_000 }));
    await loadPinLock(T0);
    expect(checkPin('1234', PINS, T0).kind).toBe('locked');
  });
});

describe('loadPinLock racing with attempts', () => {
  test('keeps an attempt made before the load resolved', async () => {
    checkPin('0000', PINS, T0);
    await flush();
    await AsyncStorage.setItem(
      LOCK_KEY,
      JSON.stringify({ fails: 2, lockedUntil: 0, lastFailAt: T0 - 1000 }),
    );
    await loadPinLock(T0);
    failTimes(MAX_TRIES - 3);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('does not lower a larger in-memory count', async () => {
    failTimes(3);
    await AsyncStorage.setItem(
      LOCK_KEY,
      JSON.stringify({ fails: 1, lockedUntil: 0, lastFailAt: T0 - 1000 }),
    );
    await loadPinLock(T0);
    failTimes(MAX_TRIES - 4);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('keeps the larger lockedUntil', async () => {
    failTimes(MAX_TRIES);
    await AsyncStorage.setItem(LOCK_KEY, JSON.stringify({ fails: 0, lockedUntil: T0 + 10_000 }));
    await loadPinLock(T0);
    expect(checkPin('1234', PINS, T0)).toMatchObject({ kind: 'locked', seconds: 60 });
  });
});

describe('persistence', () => {
  test('fail count survives a restart', async () => {
    failTimes(MAX_TRIES - 1);
    await flush();
    resetPinGuardForTests();
    await loadPinLock(T0);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('lockout survives a restart', async () => {
    failTimes(MAX_TRIES);
    await flush();
    resetPinGuardForTests();
    await loadPinLock(T0);
    expect(checkPin('1234', PINS, T0 + 5_000)).toEqual({
      kind: 'locked',
      justLocked: false,
      seconds: 55,
    });
  });

  test('a correct PIN clears the stored fail count', async () => {
    failTimes(MAX_TRIES - 1);
    checkPin('1234', PINS, T0);
    await flush();
    resetPinGuardForTests();
    await loadPinLock(T0);
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('loads the old format (lockedUntil as a bare number string)', async () => {
    await AsyncStorage.setItem(LOCK_KEY, String(T0 + 30_000));
    await loadPinLock(T0);
    expect(checkPin('1234', PINS, T0)).toEqual({
      kind: 'locked',
      justLocked: false,
      seconds: 30,
    });
  });

  test('ignores garbage in storage', async () => {
    await AsyncStorage.setItem(LOCK_KEY, '{nope');
    await loadPinLock(T0);
    expect(checkPin('1234', PINS, T0)).toEqual({ kind: 'ok' });
  });

  test('tolerates storage failures', async () => {
    const get = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('x'));
    const set = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('x'));
    await expect(loadPinLock(T0)).resolves.toBeUndefined();
    expect(checkPin('0000', PINS, T0)).toEqual({ kind: 'wrong' });
    await flush();
    get.mockRestore();
    set.mockRestore();
  });
});
