import type { ReactNode } from 'react';
import {
  Image,
  type KeyboardTypeOptions,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type StoredFile, UNOFFICIAL_TEXT, textOn } from '../config';
import { fileExists } from '../files';
import { s } from '../styles';
import { useTheme } from '../theme';

const BADGE_GAP = 14;

/** Themed button; `primary` uses the accent colour. */
export function Btn({
  label,
  onPress,
  primary,
  big,
  testID,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  big?: boolean;
  testID?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        primary && { backgroundColor: t.accent },
        big && s.btnBig,
        pressed && s.pressed,
      ]}
    >
      <Text style={[s.btnText, primary && { color: textOn(t.accent) }, big && { fontSize: 22 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Titled group in the settings screen. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.h2}>{title}</Text>
      {children}
    </View>
  );
}

/** Labelled single-line text input. */
export function Field({
  label,
  value,
  onChange,
  keyboardType,
  maxLength,
  testID,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  testID?: string;
}) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.small}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        style={s.input}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        maxLength={maxLength}
        disableFullscreenUI
      />
    </View>
  );
}

/** Labelled switch row. */
export function Toggle({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  return (
    <View style={[s.rowBetween, { marginBottom: 10 }]}>
      <Text style={s.body}>{label}</Text>
      <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}

/** The home screen title and logo. Holding it for 2 seconds calls `onHold`. */
export function TitleButton({
  title,
  logo,
  onHold,
  testID,
}: {
  title: string;
  logo: StoredFile | null;
  onHold: () => void;
  testID: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      onLongPress={onHold}
      delayLongPress={2000}
      style={{ alignItems: 'center' }}
    >
      {fileExists(logo) && <Image source={{ uri: logo.uri }} style={s.logo} resizeMode="contain" />}
      <Text style={[s.title, { color: textOn(t.background) }]}>{title}</Text>
    </Pressable>
  );
}

/** Fixed "unofficial" label for public screens. Cannot be disabled. */
export function UnofficialBadge() {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      testID="unofficial-badge"
      style={[s.unofficial, { bottom: bottom + BADGE_GAP }]}
      pointerEvents="none"
    >
      <Text style={s.unofficialText}>{UNOFFICIAL_TEXT}</Text>
    </View>
  );
}
