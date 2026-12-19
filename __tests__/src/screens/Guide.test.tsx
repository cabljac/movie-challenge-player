import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { GUIDE_IDLE_MS } from '../../../src/config';
import { Guide } from '../../../src/screens/Guide';

let onDone: jest.Mock<void, []>;

beforeEach(() => {
  onDone = jest.fn();
});

afterEach(() => {
  jest.useRealTimers();
});

const renderGuide = (defaultPin = false) =>
  render(<Guide title="Film night" logo={null} defaultPin={defaultPin} onDone={onDone} />);

const press = async (testID: string) => fireEvent.press(screen.getByTestId(testID));

const stepText = () => screen.getByTestId('guide-step').props.children as string;

async function goToStep(n: number) {
  for (let i = 1; i < n; i++) await press('guide-next');
}

test('starts on step 1 with the Unofficial badge', async () => {
  await renderGuide();
  expect(stepText()).toBe('Step 1 of 5');
  expect(screen.getByTestId('unofficial-badge')).toBeOnTheScreen();
  expect(screen.queryByTestId('guide-back')).toBeNull();
});

test('Next and Back move between steps', async () => {
  await renderGuide();
  await press('guide-next');
  expect(stepText()).toBe('Step 2 of 5');
  await press('guide-back');
  expect(stepText()).toBe('Step 1 of 5');
});

test.each([1, 2, 3, 4])('Skip closes the guide from step %i', async (n) => {
  await renderGuide();
  await goToStep(n);
  await press('guide-skip');
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('the last step has Done instead of Next and Skip', async () => {
  await renderGuide();
  await goToStep(5);
  expect(stepText()).toBe('Step 5 of 5');
  expect(screen.queryByTestId('guide-next')).toBeNull();
  expect(screen.queryByTestId('guide-skip')).toBeNull();
  await press('guide-done');
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('the practice step shows the real title to hold', async () => {
  await renderGuide();
  await goToStep(2);
  expect(screen.getByText('Try it on the title now:', { exact: false })).toBeOnTheScreen();
  expect(screen.getByTestId('guide-practice')).toHaveTextContent('Film night');
});

test('holding the title confirms the gesture', async () => {
  await renderGuide();
  await goToStep(2);
  expect(screen.queryByText(/That's it/)).toBeNull();
  await fireEvent(screen.getByTestId('guide-practice'), 'longPress');
  expect(screen.getByText(/That's it/)).toBeOnTheScreen();
});

test('the PIN step names 1234 only while the PIN is the default', async () => {
  await renderGuide(true);
  await goToStep(3);
  expect(screen.getByText(/1234/)).toBeOnTheScreen();
});

test('the PIN step does not mention 1234 once the PIN is changed', async () => {
  await renderGuide(false);
  await goToStep(3);
  expect(screen.queryByText(/1234/)).toBeNull();
  expect(screen.getByText(/PIN has been changed/)).toBeOnTheScreen();
});

test('closes itself after the idle time', async () => {
  jest.useFakeTimers();
  await renderGuide();
  await act(async () => jest.advanceTimersByTime(GUIDE_IDLE_MS - 1));
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('any touch restarts the idle time', async () => {
  jest.useFakeTimers();
  await renderGuide();
  await goToStep(2);
  await act(async () => jest.advanceTimersByTime(GUIDE_IDLE_MS - 1000));
  await fireEvent(screen.getByTestId('guide-screen'), 'touchStart');
  await act(async () => jest.advanceTimersByTime(GUIDE_IDLE_MS - 1));
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('moving to another step restarts the idle time', async () => {
  jest.useFakeTimers();
  await renderGuide();
  await act(async () => jest.advanceTimersByTime(GUIDE_IDLE_MS - 1000));
  await press('guide-next');
  await act(async () => jest.advanceTimersByTime(GUIDE_IDLE_MS - 1));
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(onDone).toHaveBeenCalledTimes(1);
});
