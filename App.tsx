import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PinModal } from './src/components/PinModal';
import { type Config, DEFAULT_PIN, type Group, type Video } from './src/config';
import { fileExists } from './src/files';
import { loadPinLock } from './src/pinGuard';
import { Confirm } from './src/screens/Confirm';
import { Guide } from './src/screens/Guide';
import { Home } from './src/screens/Home';
import { Player } from './src/screens/Player';
import { Settings } from './src/screens/Settings';
import { Thanks } from './src/screens/Thanks';
import { loadConfig, saveConfig } from './src/storage';
import { s } from './src/styles';
import { ThemeContext } from './src/theme';

type Screen = 'guide' | 'home' | 'confirm' | 'play' | 'thanks' | 'settings';

/** Public flows that reset to home when the tablet leaves the app. */
const PUBLIC_FLOW: Screen[] = ['guide', 'confirm', 'play', 'thanks'];

/** Root: owns the config, the current screen and the PIN prompt. */
export default function App() {
  useKeepAwake();
  const [config, setConfig] = useState<Config | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [current, setCurrent] = useState<Video | null>(null);
  // null = closed, 'settings' = opening settings, or a video awaiting approval
  const [pinFor, setPinFor] = useState<'settings' | Video | null>(null);

  useEffect(() => {
    void loadConfig().then((c) => {
      if (c.showGuide) setScreen('guide');
      setConfig(c);
    });
    void loadPinLock();
  }, []);

  const save = useCallback((c: Config) => {
    setConfig(c);
    saveConfig(c);
  }, []);

  const goHome = useCallback(() => {
    setCurrent(null);
    setScreen('home');
  }, []);

  const thanksSeconds = config?.thanksSeconds ?? 0;
  const finished = useCallback(() => {
    if (thanksSeconds > 0) setScreen('thanks');
    else goHome();
  }, [thanksSeconds, goHome]);

  const playError = useCallback(
    (msg?: string) => {
      Alert.alert(
        'Could not play this video',
        msg || 'The file may be damaged or in an unsupported format. Try an MP4 (H.264).',
      );
      goHome();
    },
    [goHome],
  );

  // Back never leaves the app, so the public can't wander into the tablet.
  // On settings it is ignored; volunteers use "Save & close".
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (PUBLIC_FLOW.includes(screen)) goHome();
      return true;
    });
    return () => sub.remove();
  }, [screen, goHome]);

  // Leaving the app mid-flow resets it, so the next person never finds a film
  // running or a half-entered PIN. Settings are left alone: the file picker
  // also backgrounds the app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      setPinFor(null);
      if (PUBLIC_FLOW.includes(screen)) goHome();
    });
    return () => sub.remove();
  }, [screen, goHome]);

  if (!config) return <View style={s.root} />;

  const start = (video: Video) => {
    setCurrent(video);
    setScreen(config.confirmGraphic && video.graphic ? 'confirm' : 'play');
  };

  const choose = (group: Group) => {
    const video = config.videos.find((v) => v.id === group.videoId);
    if (!video || !fileExists(video.file)) {
      Alert.alert('Video not set', 'Ask a volunteer to choose this video in settings.');
      return;
    }
    if (video.requirePin) setPinFor(video);
    else start(video);
  };

  const pinOk = () => {
    const target = pinFor;
    setPinFor(null);
    if (target === 'settings') setScreen('settings');
    else if (target) start(target);
  };

  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={{ accent: config.accent, background: config.background }}>
        <View style={[s.root, { backgroundColor: config.background }]}>
          <StatusBar hidden />

          {screen === 'guide' && (
            <Guide
              title={config.title}
              logo={config.logo}
              defaultPin={config.pin === DEFAULT_PIN}
              onDone={goHome}
            />
          )}

          {screen === 'home' && (
            <Home config={config} onChoose={choose} onSecret={() => setPinFor('settings')} />
          )}

          {screen === 'confirm' && current && (
            <Confirm onWatch={() => setScreen('play')} onBack={goHome} />
          )}

          {screen === 'play' && current?.file && (
            <Player
              file={current.file}
              allowSeek={config.allowSeek}
              onDone={finished}
              onError={playError}
              onAbandon={goHome}
            />
          )}

          {screen === 'thanks' && <Thanks seconds={config.thanksSeconds} onDone={goHome} />}

          {screen === 'settings' && <Settings config={config} onSave={save} onClose={goHome} />}

          <PinModal
            visible={pinFor !== null}
            pins={pinFor === 'settings' ? [config.pin] : [config.pin, config.approvePin]}
            message={
              pinFor && pinFor !== 'settings' ? 'A volunteer needs to approve this video.' : null
            }
            onOk={pinOk}
            onCancel={() => setPinFor(null)}
          />
        </View>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}
