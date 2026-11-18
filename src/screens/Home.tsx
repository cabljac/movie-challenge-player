import { Image, Pressable, Text, View } from 'react-native';

import { UnofficialBadge } from '../components/ui';
import { type Config, type Group, textOn } from '../config';
import { fileExists } from '../files';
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
      {/* Hold the title (or logo) for 2 seconds to open volunteer settings */}
      <Pressable
        testID="home-title"
        onLongPress={onSecret}
        delayLongPress={2000}
        style={{ alignItems: 'center' }}
      >
        {fileExists(config.logo) && (
          <Image source={{ uri: config.logo.uri }} style={s.logo} resizeMode="contain" />
        )}
        <Text style={[s.title, { color: textOn(t.background) }]}>{config.title}</Text>
      </Pressable>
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
