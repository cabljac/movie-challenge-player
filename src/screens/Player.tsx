import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PAUSE_LIMIT_MS, type StoredFile } from '../config';
import { s } from '../styles';

/** Full-screen playback with tap-to-pause, hold-to-stop and walk-away reset. */
export function Player({
  file,
  allowSeek,
  onDone,
  onError,
  onAbandon,
}: {
  file: StoredFile;
  allowSeek: boolean;
  onDone: () => void;
  onError: (message?: string) => void;
  onAbandon: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const started = useRef(false);
  const startTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const player = useVideoPlayer(file.uri, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    let ended = false;
    const end = () => {
      if (!ended) {
        ended = true;
        onDone();
      }
    };
    const subs = [
      player.addListener('playToEnd', end),
      player.addListener('playingChange', (e) => {
        if (e.isPlaying) {
          started.current = true;
          clearTimeout(startTimer.current);
        }
        if (!ended && started.current) setPaused(!e.isPlaying);
      }),
      player.addListener('statusChange', (e) => {
        if (e.status === 'error' && !ended) {
          ended = true;
          onError(e.error?.message);
        }
      }),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [player, onDone, onError]);

  // A file that never starts (stuck buffer, no error) must not leave the screen black.
  useEffect(() => {
    startTimer.current = setTimeout(onAbandon, PAUSE_LIMIT_MS);
    return () => clearTimeout(startTimer.current);
  }, [onAbandon]);

  // Left paused (someone walked away): go back to the start screen.
  useEffect(() => {
    if (!paused) return undefined;
    const timer = setTimeout(onAbandon, PAUSE_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [paused, onAbandon]);

  const togglePause = () => (player.playing ? player.pause() : player.play());

  return (
    <View testID="player-screen" style={s.player}>
      <VideoView
        style={StyleSheet.absoluteFill}
        player={player}
        nativeControls={allowSeek}
        contentFit="contain"
        fullscreenOptions={{ enable: false }}
        allowsPictureInPicture={false}
      />
      {!allowSeek && (
        <Pressable
          testID="player-toggle"
          style={[StyleSheet.absoluteFill, s.center0]}
          onPress={togglePause}
        >
          {paused && (
            <View style={s.pausedBadge}>
              <Text style={s.pausedText}>Paused — tap to continue</Text>
            </View>
          )}
        </Pressable>
      )}
      <Pressable testID="player-stop" onLongPress={onDone} delayLongPress={1200} style={s.stopBtn}>
        <Text style={s.stopText}>Hold to stop</Text>
      </Pressable>
    </View>
  );
}
