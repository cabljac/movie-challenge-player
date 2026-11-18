import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';

import { UnofficialBadge } from '../components/ui';
import { textOn } from '../config';
import { s } from '../styles';
import { useTheme } from '../theme';

/** Thank-you screen; returns home after `seconds` or on tap. */
export function Thanks({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const t = useTheme();
  useEffect(() => {
    const timer = setTimeout(onDone, seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds, onDone]);
  return (
    <Pressable
      testID="thanks-screen"
      style={[s.center, { backgroundColor: t.background }]}
      onPress={onDone}
    >
      <Text style={[s.h1, { color: textOn(t.background) }]}>Thank you for watching</Text>
      <Text style={[s.body, { color: textOn(t.background) }]}>
        Please chat with one of our volunteers.
      </Text>
      <UnofficialBadge />
    </Pressable>
  );
}
