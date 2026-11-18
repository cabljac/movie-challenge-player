import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as ExpoVideo from 'expo-video';

import { PAUSE_LIMIT_MS } from '../../../src/config';
import { Player } from '../../../src/screens/Player';

jest.mock('expo-video', () => ({
  ...jest.requireActual('expo-video'),
  useVideoPlayer: jest.fn(),
}));

type Listener = (payload: never) => void;

function createFakePlayer() {
  const listeners: Record<string, Listener[]> = {};
  const fake = {
    loop: true,
    playing: false,
    play: jest.fn(() => {
      fake.playing = true;
    }),
    pause: jest.fn(() => {
      fake.playing = false;
    }),
    addListener: jest.fn((event: string, cb: Listener) => {
      (listeners[event] ??= []).push(cb);
      return { remove: jest.fn() };
    }),
  };
  const emit = async (event: string, payload?: unknown) => {
    await act(async () => {
      (listeners[event] ?? []).forEach((cb) => cb(payload as never));
    });
  };
  return { fake, emit };
}

async function setup(allowSeek = false) {
  const { fake, emit } = createFakePlayer();
  jest.mocked(ExpoVideo.useVideoPlayer).mockReturnValue(fake as unknown as ExpoVideo.VideoPlayer);
  const onDone = jest.fn();
  const onError = jest.fn();
  const onAbandon = jest.fn();
  await render(
    <Player
      file={{ uri: 'file:///v.mp4', name: 'v.mp4' }}
      allowSeek={allowSeek}
      onDone={onDone}
      onError={onError}
      onAbandon={onAbandon}
    />,
  );
  return { fake, emit, onDone, onError, onAbandon };
}

afterEach(() => {
  jest.useRealTimers();
});

const badge = () => screen.queryByText(/Paused/);

test('does not show the paused badge while loading, before playback starts', async () => {
  const { emit } = await setup();
  await emit('playingChange', { isPlaying: false });
  expect(badge()).toBeNull();
});

test('shows the badge after playback started and then paused', async () => {
  const { emit } = await setup();
  await emit('playingChange', { isPlaying: true });
  expect(badge()).toBeNull();
  await emit('playingChange', { isPlaying: false });
  expect(badge()).toBeTruthy();
  await emit('playingChange', { isPlaying: true });
  expect(badge()).toBeNull();
});

test('tapping toggles between pause and play', async () => {
  const { fake, emit } = await setup();
  await emit('playingChange', { isPlaying: true });
  fake.playing = true;
  await fireEvent.press(screen.getByTestId('player-toggle'));
  expect(fake.pause).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('player-toggle'));
  expect(fake.play).toHaveBeenCalledTimes(1);
});

test('playToEnd calls onDone once even when fired twice', async () => {
  const { emit, onDone } = await setup();
  await emit('playToEnd');
  await emit('playToEnd');
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('an error status calls onError once and suppresses later onDone', async () => {
  const { emit, onDone, onError } = await setup();
  await emit('statusChange', { status: 'error', error: { message: 'bad codec' } });
  await emit('statusChange', { status: 'error', error: { message: 'bad codec' } });
  await emit('playToEnd');
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith('bad codec');
  expect(onDone).not.toHaveBeenCalled();
});

test('long-press on stop calls onDone', async () => {
  const { onDone } = await setup();
  await fireEvent(screen.getByTestId('player-stop'), 'longPress');
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('abandons after being paused for PAUSE_LIMIT_MS', async () => {
  jest.useFakeTimers();
  const { emit, onAbandon } = await setup();
  await emit('playingChange', { isPlaying: true });
  await emit('playingChange', { isPlaying: false });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS - 1);
  });
  expect(onAbandon).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(onAbandon).toHaveBeenCalledTimes(1);
});

test('resuming before the limit does not abandon', async () => {
  jest.useFakeTimers();
  const { emit, onAbandon } = await setup();
  await emit('playingChange', { isPlaying: true });
  await emit('playingChange', { isPlaying: false });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS - 1000);
  });
  await emit('playingChange', { isPlaying: true });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS);
  });
  expect(onAbandon).not.toHaveBeenCalled();
});

test('with allowSeek the tap overlay is absent', async () => {
  await setup(true);
  expect(screen.queryByTestId('player-toggle')).toBeNull();
  expect(screen.getByTestId('player-stop')).toBeTruthy();
});

test('abandons when playback never starts within PAUSE_LIMIT_MS', async () => {
  jest.useFakeTimers();
  const { emit, onAbandon } = await setup();
  await emit('playingChange', { isPlaying: false });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS - 1);
  });
  expect(onAbandon).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(onAbandon).toHaveBeenCalledTimes(1);
  expect(badge()).toBeNull();
});

test('starting playback cancels the never-started timer', async () => {
  jest.useFakeTimers();
  const { emit, onAbandon } = await setup();
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS - 1000);
  });
  await emit('playingChange', { isPlaying: true });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS);
  });
  expect(onAbandon).not.toHaveBeenCalled();
});

test('with allowSeek a pause via player events still abandons after the limit', async () => {
  jest.useFakeTimers();
  const { emit, onAbandon } = await setup(true);
  await emit('playingChange', { isPlaying: true });
  await emit('playingChange', { isPlaying: false });
  await act(async () => {
    jest.advanceTimersByTime(PAUSE_LIMIT_MS - 1);
  });
  expect(onAbandon).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(onAbandon).toHaveBeenCalledTimes(1);
});
