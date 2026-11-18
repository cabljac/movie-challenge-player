import { useEffect, useState, useCallback, createContext, useContext } from 'react';
import {
  View, Text, Pressable, StyleSheet, Modal, TextInput,
  ScrollView, Alert, Switch, BackHandler, ActivityIndicator, AppState, Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as DocumentPicker from 'expo-document-picker';
import { File, Directory, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useKeepAwake } from 'expo-keep-awake';

const STORAGE_KEY = 'wtf-player-config-v1';

const DEFAULT_CONFIG = {
  title: '3 Minute Movie Challenge',
  question: 'How old are you?',
  pin: '1234',             // opens settings (also approves videos)
  approvePin: '',          // optional separate PIN that only approves videos
  allowSeek: false,        // show native seek/pause controls
  confirmGraphic: true,    // "are you ready?" step before graphic videos
  thanksSeconds: 10,       // thank-you screen duration (0 = skip)
  accent: '#e8a33d',       // buttons and highlights
  background: '#14213d',   // screen background
  logo: null,              // optional image picked on the tablet
  videos: [
    { id: 'cartoon', name: 'Cartoon', graphic: false, requirePin: false, file: null },
    { id: 'censored', name: 'Censored', graphic: true, requirePin: false, file: null },
    { id: 'uncensored', name: 'Uncensored', graphic: true, requirePin: true, file: null },
  ],
  groups: [
    { id: 'g1', label: 'Under 12', videoId: 'cartoon' },
    { id: 'g2', label: '12 – 15', videoId: 'censored' },
    { id: 'g3', label: '16+', videoId: 'uncensored' },
  ],
};

const DEFAULT_PIN = '1234';
const LOCK_KEY = 'wtf-player-pin-lock';
const MAX_TRIES = 5;          // wrong PINs allowed before a lockout
const LOCK_MS = 60 * 1000;    // lockout length
const PAUSE_LIMIT_MS = 2 * 60 * 1000; // paused this long -> back to start

// Shared by every PIN prompt so closing and reopening doesn't reset the count.
const pinGuard = { fails: 0, lockedUntil: 0 };

// Repair anything missing or odd in a saved config (older versions, bad data).
function normalise(saved) {
  const c = { ...DEFAULT_CONFIG, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!Array.isArray(c.videos)) c.videos = DEFAULT_CONFIG.videos;
  if (!Array.isArray(c.groups)) c.groups = DEFAULT_CONFIG.groups;
  c.videos = c.videos.map((v) => ({
    ...v,
    graphic: v.graphic ?? true,
    // Configs saved before this setting existed: gate the uncensored film.
    requirePin: v.requirePin ?? v.id === 'uncensored',
  }));
  if (typeof c.pin !== 'string' || c.pin.length < 4) c.pin = DEFAULT_PIN;
  if (typeof c.approvePin !== 'string') c.approvePin = '';
  if (!isHex(c.accent)) c.accent = DEFAULT_CONFIG.accent;
  if (!isHex(c.background)) c.background = DEFAULT_CONFIG.background;
  return c;
}

// Shown on every public screen and can't be turned off.
const UNOFFICIAL_TEXT = 'Unofficial app · not made or endorsed by We The Free';

const THEME_PRESETS = [
  { name: 'Navy & gold', accent: '#e8a33d', background: '#14213d' },
  { name: 'Black & white', accent: '#ffffff', background: '#0d0d0d' },
  { name: 'Forest', accent: '#8bc34a', background: '#10241a' },
  { name: 'Charcoal & red', accent: '#e5484d', background: '#1b1b1f' },
];

const isHex = (x) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);

// Black or white text, whichever reads better on the given colour.
function textOn(hex) {
  if (!isHex(hex)) return '#fff';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111' : '#fff';
}

const Theme = createContext({ accent: '#e8a33d', background: '#14213d' });

const uid = () => Math.random().toString(36).slice(2, 9);

// Pick a video and move it into the app's private storage so it
// survives restarts and plays without the original file.
async function importFile(type) {
  const res = await DocumentPicker.getDocumentAsync({
    type,
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const dir = new Directory(Paths.document, 'videos');
  if (!dir.exists) await dir.create();
  const name = asset.name || (type.startsWith('image') ? 'logo.png' : 'video.mp4');
  const safeName = `${Date.now()}-${name.replace(/[^\w.\-]/g, '_')}`;
  const dest = new File(dir, safeName);
  // `await` is harmless on SDKs where these calls are synchronous.
  await new File(asset.uri).move(dest);
  if (!dest.exists) throw new Error('The video could not be copied into the app.');
  return { uri: dest.uri, name };
}

function removeFile(file) {
  if (!file?.uri) return;
  try {
    const f = new File(file.uri);
    if (f.exists) f.delete()?.catch?.(() => {});
  } catch {}
}

function fileExists(file) {
  try { return !!file?.uri && new File(file.uri).exists; } catch { return false; }
}

// ───────────────────────── App ─────────────────────────

export default function App() {
  useKeepAwake();
  const [config, setConfig] = useState(null);
  const [screen, setScreen] = useState('home'); // home | confirm | play | thanks | settings
  const [current, setCurrent] = useState(null);
  // null = closed, 'settings' = opening settings, or a video awaiting approval
  const [pinFor, setPinFor] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((s) => setConfig(normalise(s ? JSON.parse(s) : null)))
      .catch(() => setConfig(normalise(null)));
    AsyncStorage.getItem(LOCK_KEY)
      .then((v) => { pinGuard.lockedUntil = Number(v) || 0; })
      .catch(() => {});
  }, []);

  const save = useCallback((c) => {
    setConfig(c);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(c)).catch(() => {});
  }, []);

  const goHome = useCallback(() => { setCurrent(null); setScreen('home'); }, []);

  const finished = useCallback(() => {
    if (config?.thanksSeconds > 0) setScreen('thanks');
    else goHome();
  }, [config, goHome]);

  const playError = useCallback((msg) => {
    Alert.alert(
      'Could not play this video',
      msg || 'The file may be damaged or in an unsupported format. Try an MP4 (H.264).',
    );
    goHome();
  }, [goHome]);

  // Android back button: never leaves the app (so the public can't wander
  // into the tablet). On settings it is ignored; use "Save & close".
  // Volunteers exit with the Home button.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'confirm' || screen === 'play' || screen === 'thanks') goHome();
      return true;
    });
    return () => sub.remove();
  }, [screen, goHome]);

  // If someone leaves the app (Home button) mid-flow, reset to the start
  // screen so the next person never walks up to a film already running or a
  // half-entered PIN. Settings are left alone: the file picker also
  // backgrounds the app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      setPinFor(null);
      if (screen === 'confirm' || screen === 'play' || screen === 'thanks') goHome();
    });
    return () => sub.remove();
  }, [screen, goHome]);

  if (!config) return <View style={s.root} />;

  const choose = (group) => {
    const video = config.videos.find((v) => v.id === group.videoId);
    if (!video || !fileExists(video.file)) {
      Alert.alert('Video not set', 'Ask a volunteer to choose this video in settings.');
      return;
    }
    if (video.requirePin) {
      setPinFor(video);
      return;
    }
    start(video);
  };

  const start = (video) => {
    setCurrent(video);
    setScreen(config.confirmGraphic && video.graphic ? 'confirm' : 'play');
  };

  const pinOk = () => {
    const target = pinFor;
    setPinFor(null);
    if (target === 'settings') setScreen('settings');
    else if (target) start(target);
  };

  const theme = { accent: config.accent, background: config.background };

  return (
    <Theme.Provider value={theme}>
    <View style={[s.root, { backgroundColor: config.background }]}>
      <StatusBar hidden />

      {screen === 'home' && (
        <Home config={config} onChoose={choose} onSecret={() => setPinFor('settings')} />
      )}

      {screen === 'confirm' && current && (
        <Confirm onWatch={() => setScreen('play')} onBack={goHome} />
      )}

      {screen === 'play' && current && (
        <Player
          video={current}
          allowSeek={config.allowSeek}
          onDone={finished}
          onError={playError}
          onAbandon={goHome}
        />
      )}

      {screen === 'thanks' && (
        <Thanks seconds={config.thanksSeconds} onDone={goHome} />
      )}

      {screen === 'settings' && (
        <Settings config={config} onSave={save} onClose={goHome} />
      )}

      <PinModal
        visible={pinFor !== null}
        pins={pinFor === 'settings' ? [config.pin] : [config.pin, config.approvePin]}
        message={pinFor && pinFor !== 'settings'
          ? 'A volunteer needs to approve this video.'
          : null}
        onOk={pinOk}
        onCancel={() => setPinFor(null)}
      />
    </View>
    </Theme.Provider>
  );
}

// ───────────────────────── Screens ─────────────────────────

function Home({ config, onChoose, onSecret }) {
  const t = useContext(Theme);
  const showLogo = fileExists(config.logo);
  return (
    <View style={[s.center, { backgroundColor: t.background }]}>
      {/* Hold the title (or logo) for 2 seconds to open volunteer settings */}
      <Pressable onLongPress={onSecret} delayLongPress={2000} style={{ alignItems: 'center' }}>
        {showLogo && (
          <Image source={{ uri: config.logo.uri }} style={s.logo} resizeMode="contain" />
        )}
        <Text style={[s.title, { color: textOn(t.background) }]}>{config.title}</Text>
      </Pressable>
      <Text style={[s.question, { color: textOn(t.background), opacity: 0.8 }]}>{config.question}</Text>
      <View style={s.groupRow}>
        {config.groups.map((g) => (
          <Pressable
            key={g.id}
            onPress={() => onChoose(g)}
            style={({ pressed }) => [s.groupBtn, { backgroundColor: t.accent }, pressed && s.pressed]}
          >
            <Text style={[s.groupText, { color: textOn(t.accent) }]}>{g.label}</Text>
          </Pressable>
        ))}
      </View>
      <UnofficialBadge />
    </View>
  );
}

function UnofficialBadge() {
  return (
    <View style={s.unofficial} pointerEvents="none">
      <Text style={s.unofficialText}>{UNOFFICIAL_TEXT}</Text>
    </View>
  );
}

function Confirm({ onWatch, onBack }) {
  const t = useContext(Theme);
  return (
    <View style={[s.center, { backgroundColor: t.background }]}>
      <Text style={[s.h1, { color: textOn(t.background) }]}>Before you watch</Text>
      <Text style={[s.body, { color: textOn(t.background) }]}>
        This film contains real footage that some people find upsetting.
        You can stop at any time.
      </Text>
      <View style={s.row}>
        <Btn label="Go back" onPress={onBack} big />
        <Btn label="I'm ready" onPress={onWatch} primary big />
      </View>
      <UnofficialBadge />
    </View>
  );
}

function Player({ video, allowSeek, onDone, onError, onAbandon }) {
  const [paused, setPaused] = useState(false);
  const player = useVideoPlayer(video.file.uri, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    let ended = false;
    const end = () => { if (!ended) { ended = true; onDone(); } };
    const subs = [
      player.addListener('playToEnd', end),
      player.addListener('playingChange', (e) => {
        const playing = typeof e === 'boolean' ? e : e?.isPlaying;
        if (!ended) setPaused(!playing);
      }),
      player.addListener('statusChange', (e) => {
        if (e?.status === 'error' && !ended) { ended = true; onError(e?.error?.message); }
      }),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [player, onDone, onError]);

  // Left paused (someone walked away): go back to the start screen.
  useEffect(() => {
    if (!paused) return undefined;
    const t = setTimeout(onAbandon, PAUSE_LIMIT_MS);
    return () => clearTimeout(t);
  }, [paused, onAbandon]);

  const togglePause = () => (player.playing ? player.pause() : player.play());

  return (
    <View style={s.player}>
      <VideoView
        style={StyleSheet.absoluteFill}
        player={player}
        nativeControls={allowSeek}
        contentFit="contain"
        fullscreenOptions={{ enable: false }}
        allowsPictureInPicture={false}
      />
      {!allowSeek && (
        <Pressable style={[StyleSheet.absoluteFill, s.center0]} onPress={togglePause}>
          {paused && (
            <View style={s.pausedBadge}>
              <Text style={s.pausedText}>Paused — tap to continue</Text>
            </View>
          )}
        </Pressable>
      )}
      <Pressable onLongPress={onDone} delayLongPress={1200} style={s.stopBtn}>
        <Text style={s.stopText}>Hold to stop</Text>
      </Pressable>
    </View>
  );
}

function Thanks({ seconds, onDone }) {
  const t = useContext(Theme);
  useEffect(() => {
    const t = setTimeout(onDone, seconds * 1000);
    return () => clearTimeout(t);
  }, [seconds, onDone]);
  return (
    <Pressable style={[s.center, { backgroundColor: t.background }]} onPress={onDone}>
      <Text style={[s.h1, { color: textOn(t.background) }]}>Thank you for watching</Text>
      <Text style={[s.body, { color: textOn(t.background) }]}>Please chat with one of our volunteers.</Text>
      <UnofficialBadge />
    </Pressable>
  );
}

// ───────────────────────── Settings ─────────────────────────

function Settings({ config, onSave, onClose }) {
  const [c, setC] = useState(config);
  const [busy, setBusy] = useState(false);

  const update = (patch) => setC((prev) => ({ ...prev, ...patch }));
  const updateVideo = (id, patch) =>
    update({ videos: c.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  const updateGroup = (id, patch) =>
    update({ groups: c.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) });

  // Immediate saves (after importing/removing files) must never store a
  // half-typed PIN, or a volunteer could be locked out / left with no PIN.
  const approveOk = (x) => x.approvePin === '' || (x.approvePin.length >= 4 && x.approvePin !== x.pin);
  const persist = (next) =>
    onSave({
      ...next,
      pin: next.pin && next.pin.length >= 4 ? next.pin : config.pin,
      approvePin: approveOk(next) ? next.approvePin : config.approvePin,
    });

  const pick = async (video) => {
    try {
      setBusy(true);
      const file = await importFile('video/*');
      if (file) {
        removeFile(video.file);
        const next = { ...c, videos: c.videos.map((v) => (v.id === video.id ? { ...v, file } : v)) };
        setC(next);
        persist(next); // save now so the copied file is never orphaned
      }
    } catch (e) {
      Alert.alert('Could not import video', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const pickLogo = async () => {
    try {
      setBusy(true);
      const file = await importFile('image/*');
      if (file) {
        removeFile(c.logo);
        const next = { ...c, logo: file };
        setC(next);
        persist(next);
      }
    } catch (e) {
      Alert.alert('Could not import image', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const removeLogo = () => {
    removeFile(c.logo);
    const next = { ...c, logo: null };
    setC(next);
    persist(next);
  };

  const deleteVideo = (video) => {
    Alert.alert('Remove video?', video.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: () => {
          removeFile(video.file);
          const videos = c.videos.filter((v) => v.id !== video.id);
          // Never silently re-route a group to some other video (could send
          // "Under 12" to the uncensored film). Leave it unassigned instead.
          const groups = c.groups.map((g) =>
            g.videoId === video.id ? { ...g, videoId: null } : g);
          const next = { ...c, videos, groups };
          setC(next);
          persist(next);
        },
      },
    ]);
  };

  const done = () => {
    if (!c.pin || c.pin.length < 4) {
      Alert.alert('PIN too short', 'Use at least 4 digits.');
      return;
    }
    if (!isHex(c.accent) || !isHex(c.background)) {
      Alert.alert('Colours', 'Colours must look like #14213d (a # and 6 letters/numbers).');
      return;
    }
    if (!approveOk(c)) {
      Alert.alert('Approval PIN', 'Use at least 4 digits, different from the settings PIN, or leave it empty.');
      return;
    }
    if (c.groups.length === 0) {
      Alert.alert('No age groups', 'Add at least one age group.');
      return;
    }
    if (c.groups.some((g) => !g.label.trim()) || c.videos.some((v) => !v.name.trim())) {
      Alert.alert('Missing names', 'Every age group and video needs a name.');
      return;
    }
    const unassigned = c.groups.filter((g) => !c.videos.some((v) => v.id === g.videoId));
    const finish = () => { onSave(c); onClose(); };
    const warnings = [];
    if (c.pin === DEFAULT_PIN) {
      warnings.push('The PIN is still 1234, which is the first thing anyone will guess.');
    }
    if (unassigned.length) {
      warnings.push(`${unassigned.map((g) => g.label).join(', ')} won't play anything (no video chosen).`);
    }
    const noFile = c.groups
      .map((g) => c.videos.find((v) => v.id === g.videoId))
      .filter((v) => v && !fileExists(v.file));
    if (noFile.length) {
      warnings.push(`No file chosen yet for: ${[...new Set(noFile.map((v) => v.name))].join(', ')}.`);
    }
    if (warnings.length) {
      Alert.alert('Check before saving', `${warnings.join('\n\n')}\n\nSave anyway?`, [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Save', onPress: finish },
      ]);
      return;
    }
    finish();
  };

  return (
    <View style={s.root}>
      <View style={s.settingsHeader}>
        <View>
          <Text style={[s.h1, { textAlign: 'left', marginBottom: 2 }]}>Volunteer settings</Text>
          <Text style={s.small}>{UNOFFICIAL_TEXT}</Text>
        </View>
        <Btn label="Save & close" onPress={done} primary />
      </View>

      <ScrollView contentContainerStyle={s.settingsBody}>
        <Section title="Screen text">
          <Field label="Title" value={c.title} onChange={(t) => update({ title: t })} />
          <Field label="Question" value={c.question} onChange={(t) => update({ question: t })} />
        </Section>

        <Section title="Look">
          <Text style={s.small}>Logo (optional, shown above the title)</Text>
          <View style={[s.row, { marginBottom: 10 }]}>
            {fileExists(c.logo) && (
              <Image source={{ uri: c.logo.uri }} style={s.logoThumb} resizeMode="contain" />
            )}
            <Btn label={c.logo ? 'Change logo' : 'Choose logo'} onPress={pickLogo} />
            {c.logo && <Btn label="Remove" onPress={removeLogo} />}
          </View>
          <Text style={s.small}>Colour presets</Text>
          <View style={[s.chips, { marginBottom: 10 }]}>
            {THEME_PRESETS.map((p) => (
              <Pressable
                key={p.name}
                onPress={() => update({ accent: p.accent, background: p.background })}
                style={[s.chip, s.row, { gap: 8 }]}
              >
                <View style={[s.swatch, { backgroundColor: p.background }]} />
                <View style={[s.swatch, { backgroundColor: p.accent }]} />
                <Text style={s.chipText}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Field
                label="Button colour"
                value={c.accent}
                maxLength={7}
                onChange={(x) => update({ accent: x.trim() })}
              />
            </View>
            <View style={[s.swatchBig, { backgroundColor: isHex(c.accent) ? c.accent : '#000' }]} />
            <View style={{ flex: 1 }}>
              <Field
                label="Background colour"
                value={c.background}
                maxLength={7}
                onChange={(x) => update({ background: x.trim() })}
              />
            </View>
            <View style={[s.swatchBig, { backgroundColor: isHex(c.background) ? c.background : '#000' }]} />
          </View>
          <Text style={s.small}>
            To match We The Free's own colours exactly, copy the hex codes from their
            organiser design assets. The "Unofficial" label always stays on.
          </Text>
        </Section>

        <Section title="Videos">
          {c.videos.map((v) => (
            <View key={v.id} style={s.card}>
              <View style={s.rowBetween}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  value={v.name}
                  onChangeText={(t) => updateVideo(v.id, { name: t })}
                />
                <Btn label="✕" onPress={() => deleteVideo(v)} />
              </View>
              <Text style={[s.small, !fileExists(v.file) && s.warn]}>
                {fileExists(v.file) ? `File: ${v.file.name}` : 'No file chosen'}
              </Text>
              <View style={s.rowBetween}>
                <Btn label={v.file ? 'Change file' : 'Choose file'} onPress={() => pick(v)} />
                <View>
                  <View style={[s.row, { justifyContent: 'flex-end' }]}>
                    <Text style={s.small}>Graphic content (warning screen)</Text>
                    <Switch value={v.graphic} onValueChange={(x) => updateVideo(v.id, { graphic: x })} />
                  </View>
                  <View style={[s.row, { justifyContent: 'flex-end' }]}>
                    <Text style={s.small}>Volunteer PIN required</Text>
                    <Switch value={!!v.requirePin} onValueChange={(x) => updateVideo(v.id, { requirePin: x })} />
                  </View>
                </View>
              </View>
            </View>
          ))}
          <Btn
            label="+ Add video (e.g. special event)"
            onPress={() => update({
              videos: [...c.videos, { id: uid(), name: 'Special event', graphic: true, requirePin: false, file: null }],
            })}
          />
        </Section>

        <Section title="Age groups → video">
          {c.groups.map((g) => (
            <View key={g.id} style={s.card}>
              <View style={s.rowBetween}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  value={g.label}
                  onChangeText={(t) => updateGroup(g.id, { label: t })}
                />
                <Btn
                  label="✕"
                  onPress={() => update({ groups: c.groups.filter((x) => x.id !== g.id) })}
                />
              </View>
              {!c.videos.some((v) => v.id === g.videoId) && (
                <Text style={[s.small, s.warn]}>No video chosen — tap one below</Text>
              )}
              <View style={s.chips}>
                {c.videos.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => updateGroup(g.id, { videoId: v.id })}
                    style={[s.chip, g.videoId === v.id && { backgroundColor: c.accent, borderColor: c.accent }]}
                  >
                    <Text
                      style={[
                        s.chipText,
                        g.videoId === v.id && { color: textOn(c.accent), fontWeight: '700' },
                      ]}
                    >
                      {v.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
          <Btn
            label="+ Add age group"
            onPress={() => update({
              groups: [...c.groups, { id: uid(), label: 'New group', videoId: null }],
            })}
          />
        </Section>

        <Section title="Playback">
          <Toggle
            label="Warning screen before graphic videos"
            value={c.confirmGraphic}
            onChange={(x) => update({ confirmGraphic: x })}
          />
          <Toggle
            label="Show seek / pause controls"
            value={c.allowSeek}
            onChange={(x) => update({ allowSeek: x })}
          />
          <Field
            label="Thank-you screen seconds (0 = off)"
            value={String(c.thanksSeconds)}
            keyboardType="number-pad"
            onChange={(t) => update({ thanksSeconds: Math.min(120, Math.max(0, parseInt(t || '0', 10) || 0)) })}
          />
        </Section>

        <Section title="Security">
          <Field
            label="Settings PIN (opens this screen, also approves videos)"
            value={c.pin}
            keyboardType="number-pad"
            maxLength={8}
            onChange={(t) => update({ pin: t.replace(/\D/g, '') })}
          />
          {c.pin === DEFAULT_PIN && (
            <Text style={[s.small, s.warn]}>Still the default PIN. Change it before an event.</Text>
          )}
          <Field
            label="Approval PIN (optional: only approves videos, can't open settings)"
            value={c.approvePin}
            keyboardType="number-pad"
            maxLength={8}
            onChange={(t) => update({ approvePin: t.replace(/\D/g, '') })}
          />
          <Text style={s.small}>
            People may watch you type a PIN to approve a film. Set an approval PIN and
            use that one in public, so the settings PIN stays private.
          </Text>
          <Text style={s.small}>Open settings by holding the title on the home screen for 2 seconds.</Text>
        </Section>
      </ScrollView>

      {busy && (
        <View style={s.busy}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={s.body}>Importing video…</Text>
        </View>
      )}
    </View>
  );
}

// ───────────────────────── Small components ─────────────────────────

function PinModal({ visible, pins, message, onOk, onCancel }) {
  const [value, setValue] = useState('');
  const close = () => { setValue(''); onCancel(); };
  const submit = () => {
    const entered = value;
    setValue('');
    const wait = Math.ceil((pinGuard.lockedUntil - Date.now()) / 1000);
    // (wait > LOCK_MS means the tablet clock was changed; don't lock forever)
    if (wait > 0 && wait <= LOCK_MS / 1000) {
      Alert.alert('Too many wrong tries', `Try again in ${wait} seconds.`);
      return;
    }
    if (entered && pins.filter(Boolean).includes(entered)) {
      pinGuard.fails = 0;
      onOk();
      return;
    }
    pinGuard.fails += 1;
    if (pinGuard.fails >= MAX_TRIES) {
      pinGuard.fails = 0;
      pinGuard.lockedUntil = Date.now() + LOCK_MS;
      AsyncStorage.setItem(LOCK_KEY, String(pinGuard.lockedUntil)).catch(() => {});
      Alert.alert('Too many wrong tries', 'Locked for 60 seconds.');
    } else {
      Alert.alert('Wrong PIN');
    }
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.modalBg}>
        <View style={s.modal}>
          <Text style={s.h2}>Volunteer PIN</Text>
          {message ? <Text style={s.small}>{message}</Text> : null}
          <TextInput
            style={s.input}
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            secureTextEntry
            autoFocus
            disableFullscreenUI
            maxLength={8}
            onSubmitEditing={submit}
          />
          <View style={s.row}>
            <Btn label="Cancel" onPress={close} />
            <Btn label={message ? 'Approve' : 'Open'} onPress={submit} primary />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Btn({ label, onPress, primary, big }) {
  const t = useContext(Theme);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.btn, primary && { backgroundColor: t.accent }, big && s.btnBig, pressed && s.pressed,
      ]}
    >
      <Text style={[s.btnText, primary && { color: textOn(t.accent) }, big && { fontSize: 22 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Section({ title, children }) {
  return (
    <View style={s.section}>
      <Text style={s.h2}>{title}</Text>
      {children}
    </View>
  );
}

function Field({ label, value, onChange, keyboardType, maxLength }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.small}>{label}</Text>
      <TextInput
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

function Toggle({ label, value, onChange }) {
  return (
    <View style={[s.rowBetween, { marginBottom: 10 }]}>
      <Text style={s.body}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

// ───────────────────────── Styles ─────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#111' },
  title: { color: '#fff', fontSize: 40, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  question: { color: '#ccc', fontSize: 26, marginBottom: 40, textAlign: 'center' },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 },
  groupBtn: {
    paddingVertical: 36, paddingHorizontal: 48,
    borderRadius: 20, minWidth: 220, alignItems: 'center',
  },
  groupText: { color: '#fff', fontSize: 32, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  logo: { width: 320, height: 120, marginBottom: 12 },
  logoThumb: { width: 80, height: 40, backgroundColor: '#222', borderRadius: 6 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: '#666' },
  swatchBig: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, borderColor: '#666', marginTop: 14 },
  unofficial: {
    position: 'absolute', bottom: 14, alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 20,
    paddingVertical: 6, paddingHorizontal: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
  },
  unofficialText: { color: '#fff', fontSize: 15, fontWeight: '600', letterSpacing: 0.3 },
  h1: { color: '#fff', fontSize: 30, fontWeight: '700', marginBottom: 16, textAlign: 'center' },
  h2: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 12 },
  body: { color: '#ddd', fontSize: 20, textAlign: 'center', marginBottom: 24, maxWidth: 700 },
  small: { color: '#aaa', fontSize: 15, marginVertical: 4 },
  warn: { color: '#f0a040' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  btn: { backgroundColor: '#333', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, marginVertical: 4 },
  btnBig: { paddingVertical: 20, paddingHorizontal: 36 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  player: { flex: 1, backgroundColor: '#000' },
  center0: { alignItems: 'center', justifyContent: 'center' },
  pausedBadge: { backgroundColor: 'rgba(0,0,0,0.7)', paddingVertical: 16, paddingHorizontal: 28, borderRadius: 12 },
  pausedText: { color: '#fff', fontSize: 24, fontWeight: '600' },
  stopBtn: {
    position: 'absolute', top: 16, right: 16, backgroundColor: 'rgba(0,0,0,0.5)',
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8,
  },
  stopText: { color: '#bbb', fontSize: 14 },
  settingsHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1, borderBottomColor: '#333',
  },
  settingsBody: { padding: 20, paddingBottom: 80 },
  section: { marginBottom: 28 },
  card: { backgroundColor: '#1c1c1c', borderRadius: 12, padding: 14, marginBottom: 12 },
  input: {
    backgroundColor: '#222', color: '#fff', fontSize: 18, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#444',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: '#555', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  chipText: { color: '#ccc', fontSize: 16 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  modal: { backgroundColor: '#1c1c1c', padding: 24, borderRadius: 16, width: 360, gap: 16 },
  busy: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center', justifyContent: 'center', gap: 16,
  },
});
