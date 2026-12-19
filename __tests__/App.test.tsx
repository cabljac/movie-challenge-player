import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import App from '../App';
import { DEFAULT_CONFIG } from '../src/config';

const STORAGE_KEY = 'wtf-player-config-v1';

test('opens on the guide by default', async () => {
  await render(<App />);
  expect(await screen.findByTestId('guide-screen')).toBeOnTheScreen();
  expect(screen.queryByTestId('home-title')).toBeNull();
});

test('skipping the guide shows the home screen with the default age groups', async () => {
  await render(<App />);
  await fireEvent.press(await screen.findByTestId('guide-skip'));
  expect(await screen.findByText('3 Minute Movie Challenge')).toBeOnTheScreen();
  expect(screen.getByText('Under 13')).toBeOnTheScreen();
  expect(screen.getByText('13-14')).toBeOnTheScreen();
  expect(screen.getByText('15+')).toBeOnTheScreen();
  expect(screen.getByText(/Unofficial app/)).toBeOnTheScreen();
});

test('the guide does not name 1234 once the PIN is changed', async () => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_CONFIG, pin: '9999' }));
  await render(<App />);
  await fireEvent.press(await screen.findByTestId('guide-next'));
  await fireEvent.press(screen.getByTestId('guide-next'));
  expect(screen.getByText(/PIN has been changed/)).toBeOnTheScreen();
  expect(screen.queryByText(/1234/)).toBeNull();
});

test('the guide names 1234 while the PIN is the default', async () => {
  await render(<App />);
  await fireEvent.press(await screen.findByTestId('guide-next'));
  await fireEvent.press(screen.getByTestId('guide-next'));
  expect(screen.getByText(/1234/)).toBeOnTheScreen();
});

test('opens on the home screen when the guide is turned off', async () => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_CONFIG, showGuide: false }));
  await render(<App />);
  expect(await screen.findByTestId('home-title')).toBeOnTheScreen();
  expect(screen.queryByTestId('guide-screen')).toBeNull();
});
