import AsyncStorage from '@react-native-async-storage/async-storage';

import {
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

describe('persistence', () => {
  test('fail count survives a restart', async () => {
    failTimes(MAX_TRIES - 1);
    await flush();
    resetPinGuardForTests();
    await loadPinLock();
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('lockout survives a restart', async () => {
    failTimes(MAX_TRIES);
    await flush();
    resetPinGuardForTests();
    await loadPinLock();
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
    await loadPinLock();
    failTimes(MAX_TRIES - 1);
    expect(checkPin('0000', PINS, T0).kind).toBe('locked');
  });

  test('loads the old format (lockedUntil as a bare number string)', async () => {
    await AsyncStorage.setItem(LOCK_KEY, String(T0 + 30_000));
    await loadPinLock();
    expect(checkPin('1234', PINS, T0)).toEqual({
      kind: 'locked',
      justLocked: false,
      seconds: 30,
    });
  });

  test('ignores garbage in storage', async () => {
    await AsyncStorage.setItem(LOCK_KEY, '{nope');
    await loadPinLock();
    expect(checkPin('1234', PINS, T0)).toEqual({ kind: 'ok' });
  });

  test('tolerates storage failures', async () => {
    const get = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('x'));
    const set = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('x'));
    await expect(loadPinLock()).resolves.toBeUndefined();
    expect(checkPin('0000', PINS, T0)).toEqual({ kind: 'wrong' });
    await flush();
    get.mockRestore();
    set.mockRestore();
  });
});
