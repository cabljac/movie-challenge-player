import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { PinModal } from '../../../src/components/PinModal';
import { MAX_TRIES, resetPinGuardForTests } from '../../../src/pinGuard';

const onOk = jest.fn();
const onCancel = jest.fn();

async function setup(message: string | null = null) {
  await render(
    <PinModal visible pins={['1234', '']} message={message} onOk={onOk} onCancel={onCancel} />,
  );
}

async function enter(value: string) {
  await fireEvent.changeText(screen.getByTestId('pin-input'), value);
  await fireEvent.press(screen.getByTestId('pin-submit'));
}

let alert: jest.SpyInstance;

beforeEach(() => {
  resetPinGuardForTests();
  onOk.mockClear();
  onCancel.mockClear();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alert.mockRestore();
});

test('correct PIN calls onOk and clears the input', async () => {
  await setup();
  await enter('1234');
  expect(onOk).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByTestId('pin-input').props.value).toBe('');
});

test('wrong PIN alerts and clears the input', async () => {
  await setup();
  await enter('0000');
  expect(alert).toHaveBeenCalledWith('Wrong PIN');
  expect(onOk).not.toHaveBeenCalled();
  expect(screen.getByTestId('pin-input').props.value).toBe('');
});

test('lockout alerts, then shows the remaining wait', async () => {
  await setup();
  for (let i = 0; i < MAX_TRIES - 1; i++) await enter('0000');
  alert.mockClear();
  await enter('0000');
  expect(alert).toHaveBeenLastCalledWith('Too many wrong tries', 'Locked for 60 seconds.');
  await enter('1234');
  expect(alert).toHaveBeenLastCalledWith(
    'Too many wrong tries',
    expect.stringMatching(/^Try again in \d+ seconds\.$/),
  );
  expect(onOk).not.toHaveBeenCalled();
});

test('Cancel calls onCancel and clears the input', async () => {
  await setup();
  await fireEvent.changeText(screen.getByTestId('pin-input'), '12');
  await fireEvent.press(screen.getByTestId('pin-cancel'));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('pin-input').props.value).toBe('');
});

test('button says Approve with a message', async () => {
  await setup('Approve this video');
  expect(screen.getByText('Approve this video')).toBeTruthy();
  expect(screen.getByText('Approve')).toBeTruthy();
  expect(screen.queryByText('Open')).toBeNull();
});

test('button says Open without a message', async () => {
  await setup();
  expect(screen.getByText('Open')).toBeTruthy();
  expect(screen.queryByText('Approve')).toBeNull();
});
