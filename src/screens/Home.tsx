import { Pressable, Text, View } from 'react-native';

import { TitleButton, UnofficialBadge } from '../components/ui';
import { type Config, type Group, textOn } from '../config';
import { s } from '../styles';
import { useTheme } from '../theme';

/** Start screen: title, question and one button per age group. */
export function Home({
  config,
  onChoose,
  onSecret,
}: {
  config: Config;
  onChoose: (group: Group) => void;
  onSecret: () => void;
}) {
  const t = useTheme();
  return (
    <View style={[s.center, { backgroundColor: t.background }]}>
      <TitleButton testID="home-title" title={config.title} logo={config.logo} onHold={onSecret} />
      <Text style={[s.question, { color: textOn(t.background), opacity: 0.8 }]}>
        {config.question}
      </Text>
      <View style={s.groupRow}>
        {config.groups.map((g) => (
          <Pressable
            key={g.id}
            testID={`group-${g.id}`}
            accessibilityRole="button"
            onPress={() => onChoose(g)}
            style={({ pressed }) => [
              s.groupBtn,
              { backgroundColor: t.accent },
              pressed && s.pressed,
            ]}
          >
            <Text style={[s.groupText, { color: textOn(t.accent) }]}>{g.label}</Text>
          </Pressable>
        ))}
      </View>
      <UnofficialBadge />
    </View>
  );
}
