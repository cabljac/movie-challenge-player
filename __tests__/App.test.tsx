import { render, screen } from '@testing-library/react-native';

import App from '../App';

test('renders the home screen with the default age groups', async () => {
  await render(<App />);
  expect(await screen.findByText('3 Minute Movie Challenge')).toBeOnTheScreen();
  expect(screen.getByText('Under 13')).toBeOnTheScreen();
  expect(screen.getByText('13-14')).toBeOnTheScreen();
  expect(screen.getByText('15+')).toBeOnTheScreen();
  expect(screen.getByText(/Unofficial app/)).toBeOnTheScreen();
});
