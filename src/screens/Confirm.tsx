import { Text, View } from 'react-native';

import { Btn, UnofficialBadge } from '../components/ui';
import { textOn } from '../config';
import { s } from '../styles';
import { useTheme } from '../theme';

/** Warning shown before a graphic video. */
export function Confirm({ onWatch, onBack }: { onWatch: () => void; onBack: () => void }) {
  const t = useTheme();
  return (
    <View testID="confirm-screen" style={[s.center, { backgroundColor: t.background }]}>
      <Text style={[s.h1, { color: textOn(t.background) }]}>Before you watch</Text>
      <Text style={[s.body, { color: textOn(t.background) }]}>
        This film contains real footage that some people find upsetting. You can stop at any time.
      </Text>
      <View style={s.row}>
        <Btn testID="confirm-back" label="Go back" onPress={onBack} big />
        <Btn testID="confirm-ready" label="I'm ready" onPress={onWatch} primary big />
      </View>
      <UnofficialBadge />
    </View>
  );
}
