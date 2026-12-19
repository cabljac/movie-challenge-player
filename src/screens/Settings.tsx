import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Btn, Field, Section, Toggle } from '../components/ui';
import {
  type Config,
  DEFAULT_PIN,
  type Group,
  isHex,
  textOn,
  THEME_PRESETS,
  uid,
  UNOFFICIAL_TEXT,
  type Video,
} from '../config';
import { fileExists, importFile, removeFile } from '../files';
import { s } from '../styles';

const approveOk = (x: Config) =>
  x.approvePin === '' || (x.approvePin.length >= 4 && x.approvePin !== x.pin);

/** PIN-protected volunteer settings. Edits a draft until "Save & close". */
export function Settings({
  config,
  onSave,
  onClose,
}: {
  config: Config;
  onSave: (c: Config) => void;
  onClose: () => void;
}) {
  const [c, setC] = useState(config);
  const [busy, setBusy] = useState<'video' | 'logo' | null>(null);

  const update = (patch: Partial<Config>) => setC((prev) => ({ ...prev, ...patch }));
  const updateVideo = (id: string, patch: Partial<Video>) =>
    update({ videos: c.videos.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
  const updateGroup = (id: string, patch: Partial<Group>) =>
    update({ groups: c.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) });

  // Immediate saves (after importing/removing files) must never store a
  // half-typed value: a short PIN could lock a volunteer out, and a bad colour
  // or blank name would be written without the checks in done().
  const persist = (next: Config) =>
    onSave({
      ...next,
      pin: next.pin && next.pin.length >= 4 ? next.pin : config.pin,
      approvePin: approveOk(next) ? next.approvePin : config.approvePin,
      accent: isHex(next.accent) ? next.accent : config.accent,
      background: isHex(next.background) ? next.background : config.background,
      videos: next.videos.map((v) =>
        v.name.trim()
          ? v
          : { ...v, name: config.videos.find((x) => x.id === v.id)?.name ?? 'Untitled video' },
      ),
      groups: (next.groups.length ? next.groups : config.groups).map((g) =>
        g.label.trim()
          ? g
          : { ...g, label: config.groups.find((x) => x.id === g.id)?.label ?? 'Untitled group' },
      ),
    });

  const pick = async (video: Video) => {
    try {
      setBusy('video');
      const file = await importFile('video/*');
      if (file) {
        removeFile(video.file);
        const next = {
          ...c,
          videos: c.videos.map((v) => (v.id === video.id ? { ...v, file } : v)),
        };
        setC(next);
        persist(next); // save now so the copied file is never orphaned
      }
    } catch (e) {
      Alert.alert('Could not import video', String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const pickLogo = async () => {
    try {
      setBusy('logo');
      const file = await importFile('image/*');
      if (file) {
        removeFile(c.logo);
        const next = { ...c, logo: file };
        setC(next);
        persist(next);
      }
    } catch (e) {
      Alert.alert('Could not import image', String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  const removeLogo = () => {
    removeFile(c.logo);
    const next = { ...c, logo: null };
    setC(next);
    persist(next);
  };

  const deleteVideo = (video: Video) => {
    Alert.alert('Remove video?', video.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeFile(video.file);
          const videos = c.videos.filter((v) => v.id !== video.id);
          // Never re-route a group to another video (could send "Under 13" to
          // the uncensored film). Leave it unassigned instead.
          const groups = c.groups.map((g) =>
            g.videoId === video.id ? { ...g, videoId: null } : g,
          );
          const next = { ...c, videos, groups };
          setC(next);
          persist(next);
        },
      },
    ]);
  };

  const deleteGroup = (group: Group) =>
    Alert.alert('Remove age group?', group.label, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => update({ groups: c.groups.filter((x) => x.id !== group.id) }),
      },
    ]);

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
      Alert.alert(
        'Approval PIN',
        'Use at least 4 digits, different from the settings PIN, or leave it empty.',
      );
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
    const finish = () => {
      onSave(c);
      onClose();
    };
    const warnings: string[] = [];
    if (c.pin === DEFAULT_PIN) {
      warnings.push('The PIN is still 1234, which is the first thing anyone will guess.');
    }
    if (unassigned.length) {
      warnings.push(
        `${unassigned.map((g) => g.label).join(', ')} won't play anything (no video chosen).`,
      );
    }
    const noFile = c.groups
      .map((g) => c.videos.find((v) => v.id === g.videoId))
      .filter((v): v is Video => !!v && !fileExists(v.file));
    if (noFile.length) {
      warnings.push(
        `No file chosen yet for: ${[...new Set(noFile.map((v) => v.name))].join(', ')}.`,
      );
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
    <View testID="settings-screen" style={s.root}>
      <View style={s.settingsHeader}>
        <View>
          <Text style={[s.h1, { textAlign: 'left', marginBottom: 2 }]}>Volunteer settings</Text>
          <Text style={s.small}>{UNOFFICIAL_TEXT}</Text>
        </View>
        <Btn testID="settings-save" label="Save & close" onPress={done} primary />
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
            <Btn
              testID="settings-logo-pick"
              label={c.logo ? 'Change logo' : 'Choose logo'}
              onPress={pickLogo}
            />
            {c.logo && <Btn testID="settings-logo-remove" label="Remove" onPress={removeLogo} />}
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
            <View
              style={[
                s.swatchBig,
                { backgroundColor: isHex(c.background) ? c.background : '#000' },
              ]}
            />
          </View>
          <Text style={s.small}>
            To match We The Free&apos;s own colours exactly, copy the hex codes from their organiser
            design assets. The &quot;Unofficial&quot; label always stays on.
          </Text>
        </Section>

        <Section title="Videos">
          {c.videos.map((v) => (
            <View key={v.id} testID={`video-${v.id}`} style={s.card}>
              <View style={s.rowBetween}>
                <TextInput
                  accessibilityLabel="Video name"
                  style={[s.input, { flex: 1 }]}
                  value={v.name}
                  onChangeText={(t) => updateVideo(v.id, { name: t })}
                />
                <Btn testID={`video-${v.id}-delete`} label="✕" onPress={() => deleteVideo(v)} />
              </View>
              <Text style={[s.small, !fileExists(v.file) && s.warn]}>
                {fileExists(v.file) ? `File: ${v.file.name}` : 'No file chosen'}
              </Text>
              <View style={s.rowBetween}>
                <Btn
                  testID={`video-${v.id}-pick`}
                  label={v.file ? 'Change file' : 'Choose file'}
                  onPress={() => pick(v)}
                />
                <View>
                  <View style={[s.row, { justifyContent: 'flex-end' }]}>
                    <Text style={s.small}>Graphic content (warning screen)</Text>
                    <Switch
                      accessibilityLabel="Graphic content"
                      value={v.graphic}
                      onValueChange={(x) => updateVideo(v.id, { graphic: x })}
                    />
                  </View>
                  <View style={[s.row, { justifyContent: 'flex-end' }]}>
                    <Text style={s.small}>Volunteer PIN required</Text>
                    <Switch
                      accessibilityLabel="Volunteer PIN required"
                      value={!!v.requirePin}
                      onValueChange={(x) => updateVideo(v.id, { requirePin: x })}
                    />
                  </View>
                </View>
              </View>
            </View>
          ))}
          <Btn
            label="+ Add video (e.g. special event)"
            onPress={() =>
              update({
                videos: [
                  ...c.videos,
                  {
                    id: uid(),
                    name: 'Special event',
                    graphic: true,
                    requirePin: false,
                    file: null,
                  },
                ],
              })
            }
          />
        </Section>

        <Section title="Age groups → video">
          {c.groups.map((g) => (
            <View key={g.id} testID={`group-edit-${g.id}`} style={s.card}>
              <View style={s.rowBetween}>
                <TextInput
                  accessibilityLabel="Age group label"
                  style={[s.input, { flex: 1 }]}
                  value={g.label}
                  onChangeText={(t) => updateGroup(g.id, { label: t })}
                />
                <Btn testID={`group-${g.id}-delete`} label="✕" onPress={() => deleteGroup(g)} />
              </View>
              {!c.videos.some((v) => v.id === g.videoId) && (
                <Text style={[s.small, s.warn]}>No video chosen — tap one below</Text>
              )}
              <View style={s.chips}>
                {c.videos.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => updateGroup(g.id, { videoId: v.id })}
                    style={[
                      s.chip,
                      g.videoId === v.id && { backgroundColor: c.accent, borderColor: c.accent },
                    ]}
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
            onPress={() =>
              update({ groups: [...c.groups, { id: uid(), label: 'New group', videoId: null }] })
            }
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
            onChange={(t) =>
              update({ thanksSeconds: Math.min(120, Math.max(0, parseInt(t || '0', 10) || 0)) })
            }
          />
        </Section>

        <Section title="Guide">
          <Toggle
            testID="settings-show-guide"
            label="Show the guide when the app opens"
            value={c.showGuide}
            onChange={(x) => update({ showGuide: x })}
          />
        </Section>

        <Section title="Security">
          <Field
            testID="settings-pin"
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
            testID="settings-approve-pin"
            label="Approval PIN (optional: only approves videos, can't open settings)"
            value={c.approvePin}
            keyboardType="number-pad"
            maxLength={8}
            onChange={(t) => update({ approvePin: t.replace(/\D/g, '') })}
          />
          <Text style={s.small}>
            People may watch you type a PIN to approve a film. Set an approval PIN and use that one
            in public, so the settings PIN stays private.
          </Text>
          <Text style={s.small}>
            Open settings by holding the title on the home screen for 2 seconds.
          </Text>
        </Section>
      </ScrollView>

      {busy && (
        <View testID="settings-busy" style={s.busy}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={s.body}>Importing {busy}…</Text>
        </View>
      )}
    </View>
  );
}
