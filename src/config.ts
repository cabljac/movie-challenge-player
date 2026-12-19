/** A file imported into the app's private storage. */
export type StoredFile = { uri: string; name: string };

/** A playable video slot. */
export type Video = {
  id: string;
  name: string;
  graphic: boolean;
  requirePin: boolean;
  file: StoredFile | null;
};

/** An age-group button on the home screen, routed to one video slot. */
export type Group = { id: string; label: string; videoId: string | null };

/** Everything a volunteer can change in settings. Persisted as JSON. */
export type Config = {
  title: string;
  question: string;
  /** Opens settings and also approves videos. */
  pin: string;
  /** Optional second PIN that only approves videos. Empty means unset. */
  approvePin: string;
  /** Show native seek/pause controls. */
  allowSeek: boolean;
  /** Show the "are you ready?" step before graphic videos. */
  confirmGraphic: boolean;
  /** Thank-you screen duration; 0 skips it. */
  thanksSeconds: number;
  /** Show the volunteer guide each time the app starts. */
  showGuide: boolean;
  accent: string;
  background: string;
  logo: StoredFile | null;
  videos: Video[];
  groups: Group[];
};

/** PIN shipped with the app; settings warn while it is unchanged. */
export const DEFAULT_PIN = '1234';

/** Shown on every public screen and can't be turned off. */
export const UNOFFICIAL_TEXT = 'Unofficial app · not made or endorsed by We The Free';

/** Paused this long, the player returns to the start screen. */
export const PAUSE_LIMIT_MS = 2 * 60 * 1000;

/** Left untouched this long, the guide returns to the start screen. */
export const GUIDE_IDLE_MS = 60 * 1000;

/** Config used on first launch and to fill gaps in saved configs. */
export const DEFAULT_CONFIG: Config = {
  title: '3 Minute Movie Challenge',
  question: 'How old are you?',
  pin: DEFAULT_PIN,
  approvePin: '',
  allowSeek: false,
  confirmGraphic: true,
  thanksSeconds: 10,
  showGuide: true,
  accent: '#e8a33d',
  background: '#14213d',
  logo: null,
  videos: [
    { id: 'cartoon', name: 'Cartoon', graphic: false, requirePin: false, file: null },
    { id: 'censored', name: 'Censored', graphic: true, requirePin: false, file: null },
    { id: 'uncensored', name: 'Uncensored', graphic: true, requirePin: false, file: null },
  ],
  groups: [
    { id: 'g1', label: 'Under 13', videoId: 'cartoon' },
    { id: 'g2', label: '13-14', videoId: 'censored' },
    { id: 'g3', label: '15+', videoId: 'uncensored' },
  ],
};

/** Colour presets offered in settings. */
export const THEME_PRESETS = [
  { name: 'Navy & gold', accent: '#e8a33d', background: '#14213d' },
  { name: 'Black & white', accent: '#ffffff', background: '#0d0d0d' },
  { name: 'Forest', accent: '#8bc34a', background: '#10241a' },
  { name: 'Charcoal & red', accent: '#e5484d', background: '#1b1b1f' },
];

/** True for a `#rrggbb` colour string. */
export const isHex = (x: unknown): x is string =>
  typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);

/** Black or white text, whichever reads better on the given colour. */
export function textOn(hex: string): string {
  if (!isHex(hex)) return '#fff';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111' : '#fff';
}

/** Short random id for new videos and groups. */
export const uid = () => Math.random().toString(36).slice(2, 9);

/** Repair anything missing or odd in a saved config (older versions, bad data). */
export function normalise(saved: unknown): Config {
  const c: Config = {
    ...DEFAULT_CONFIG,
    ...(saved && typeof saved === 'object' ? (saved as Partial<Config>) : {}),
  };
  if (!Array.isArray(c.videos)) c.videos = DEFAULT_CONFIG.videos;
  if (!Array.isArray(c.groups)) c.groups = DEFAULT_CONFIG.groups;
  c.videos = c.videos.map((v) => ({
    ...v,
    graphic: v.graphic ?? true,
    requirePin: v.requirePin ?? false,
  }));
  if (typeof c.pin !== 'string' || c.pin.length < 4) c.pin = DEFAULT_PIN;
  if (typeof c.approvePin !== 'string') c.approvePin = '';
  if (typeof c.showGuide !== 'boolean') c.showGuide = true;
  if (!isHex(c.accent)) c.accent = DEFAULT_CONFIG.accent;
  if (!isHex(c.background)) c.background = DEFAULT_CONFIG.background;
  return c;
}
