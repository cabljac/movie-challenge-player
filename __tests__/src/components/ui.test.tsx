import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UnofficialBadge } from '../../../src/components/ui';

test('unofficial badge sits above the system bars', async () => {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 2560, height: 1600 },
        insets: { top: 0, left: 0, right: 0, bottom: 48 },
      }}
    >
      <UnofficialBadge />
    </SafeAreaProvider>,
  );

  const badge = screen.getByTestId('unofficial-badge');
  expect(StyleSheet.flatten(badge.props.style).bottom).toBe(48 + 14);
});
