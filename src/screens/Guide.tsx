import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Btn, TitleButton, UnofficialBadge } from '../components/ui';
import { GUIDE_IDLE_MS, type StoredFile, textOn } from '../config';
import { s } from '../styles';
import { useTheme } from '../theme';

type Step = { title: string; body: string; extra?: ReactNode };

/**
 * Volunteer guide shown when the app starts. Read-only: anyone may see it, so
 * it changes nothing and never shows a PIN other than the shipped default.
 */
export function Guide({
  title,
  logo,
  defaultPin,
  onDone,
}: {
  title: string;
  logo: StoredFile | null;
  defaultPin: boolean;
  onDone: () => void;
}) {
  const t = useTheme();
  const fg = textOn(t.background);
  const [step, setStep] = useState(0);
  const [practised, setPractised] = useState(false);

  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const restartIdle = useCallback(() => {
    clearTimeout(idle.current);
    idle.current = setTimeout(onDone, GUIDE_IDLE_MS);
  }, [onDone]);

  // Step changes also restart it: accessibility actions can change step without a touch.
  useEffect(() => {
    restartIdle();
    return () => clearTimeout(idle.current);
  }, [step, practised, restartIdle]);

  const small = [s.small, { color: fg, opacity: 0.75, textAlign: 'center' as const }];

  const steps: Step[] = [
    {
      title: 'Volunteer guide',
      body: 'This app plays films on this tablet with no internet. A volunteer taps the age group for each visitor, and the app plays the film for that group. If you know the app, tap Skip.',
    },
    {
      title: 'Open settings',
      body: 'On the start screen, hold the title for 2 seconds. Then enter the settings PIN. Try it on the title now:',
      extra: (
        <View style={{ alignItems: 'center' }}>
          <TitleButton
            testID="guide-practice"
            title={title}
            logo={logo}
            onHold={() => setPractised(true)}
          />
          <Text style={[s.body, { color: fg, fontWeight: practised ? '700' : '400' }]}>
            {practised
              ? "That's it! On the start screen, this opens settings."
              : 'Hold the title above for 2 seconds.'}
          </Text>
        </View>
      ),
    },
    defaultPin
      ? {
          title: 'Change the PIN',
          body: 'The settings PIN is 1234 when the app is new. Anyone can guess it. In settings, change it under Security before an event.',
        }
      : {
          title: 'Settings PIN',
          body: 'The settings PIN has been changed. Keep it private. You can also set an approval PIN, which only approves films and cannot open settings.',
        },
    {
      title: 'Films',
      body: 'In settings, tap Choose file for each film. The app keeps a copy, so films play with no Wi-Fi. No film needs a PIN at first. Turn on "Volunteer PIN required" for each film that needs an adult\'s OK.',
    },
    {
      title: 'Before visitors arrive',
      body: 'Turn on App Pinning, so that visitors cannot leave the app. Five wrong PINs lock the PIN prompt for 60 seconds. You can turn off this guide in settings.',
      extra: (
        <View>
          <Text style={small}>Fire OS: Settings → Security & Privacy → App Pinning</Text>
          <Text style={small}>Android: Settings → Security → App pinning</Text>
        </View>
      ),
    },
  ];

  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <View
      testID="guide-screen"
      style={[s.center, { backgroundColor: t.background }]}
      onTouchStart={restartIdle}
    >
      <Text testID="guide-step" style={small}>
        {`Step ${step + 1} of ${steps.length}`}
      </Text>
      <Text style={[s.h1, { color: fg }]}>{current.title}</Text>
      <Text style={[s.body, { color: fg }]}>{current.body}</Text>
      {current.extra && <View style={{ marginBottom: 24 }}>{current.extra}</View>}
      <View style={s.row}>
        {!last && <Btn testID="guide-skip" label="Skip" onPress={onDone} />}
        {step > 0 && <Btn testID="guide-back" label="Back" onPress={() => setStep(step - 1)} />}
        {last ? (
          <Btn testID="guide-done" label="Done" onPress={onDone} primary />
        ) : (
          <Btn testID="guide-next" label="Next" onPress={() => setStep(step + 1)} primary />
        )}
      </View>
      <UnofficialBadge />
    </View>
  );
}
