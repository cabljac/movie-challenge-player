import { DEFAULT_CONFIG, DEFAULT_PIN, isHex, normalise, textOn } from '../../src/config';

describe('isHex', () => {
  test.each(['#000000', '#FFFFFF', '#e8a33d'])('accepts %s', (x) => {
    expect(isHex(x)).toBe(true);
  });

  test.each(['#12', '#12345', '#1234567', '123456', '#ggg000', '', ' #123456', null, 5, undefined])(
    'rejects %p',
    (x) => {
      expect(isHex(x)).toBe(false);
    },
  );
});

describe('textOn', () => {
  test('uses dark text on light backgrounds', () => {
    expect(textOn('#ffffff')).toBe('#111');
    expect(textOn('#e8a33d')).toBe('#111');
  });

  test('uses white text on dark backgrounds', () => {
    expect(textOn('#000000')).toBe('#fff');
    expect(textOn('#14213d')).toBe('#fff');
  });

  test('falls back to white for invalid colours', () => {
    expect(textOn('nope')).toBe('#fff');
  });
});

describe('normalise', () => {
  test.each([null, undefined, 'garbage', 42, true])('returns defaults for %p', (x) => {
    expect(normalise(x)).toEqual(DEFAULT_CONFIG);
  });

  test('fills gaps in a partial config from defaults', () => {
    const c = normalise({ title: 'Mine' });
    expect(c.title).toBe('Mine');
    expect(c.question).toBe(DEFAULT_CONFIG.question);
    expect(c.groups).toEqual(DEFAULT_CONFIG.groups);
  });

  test('no default video needs a PIN', () => {
    expect(DEFAULT_CONFIG.videos.map((v) => v.requirePin)).toEqual([false, false, false]);
  });

  test('old videos without requirePin need no PIN', () => {
    const c = normalise({
      videos: [
        { id: 'cartoon', name: 'A', file: null },
        { id: 'uncensored', name: 'B', file: null },
        { id: 'x', name: 'C', file: null },
      ],
    });
    expect(c.videos.map((v) => v.requirePin)).toEqual([false, false, false]);
  });

  test('keeps a saved requirePin of true', () => {
    const c = normalise({
      videos: [{ id: 'uncensored', name: 'B', file: null, requirePin: true }],
    });
    expect(c.videos[0].requirePin).toBe(true);
  });

  test('keeps an explicit requirePin and graphic value', () => {
    const c = normalise({
      videos: [{ id: 'uncensored', name: 'B', file: null, requirePin: false, graphic: false }],
    });
    expect(c.videos[0]).toMatchObject({ requirePin: false, graphic: false });
  });

  test('defaults graphic to true on old videos', () => {
    const c = normalise({ videos: [{ id: 'a', name: 'A', file: null }] });
    expect(c.videos[0].graphic).toBe(true);
  });

  test.each([undefined, 123, '12', '', ['1234'], {}])(
    'replaces bad pin %p with the default',
    (pin) => {
      expect(normalise({ pin }).pin).toBe(DEFAULT_PIN);
    },
  );

  test('keeps a valid pin', () => {
    expect(normalise({ pin: '987654' }).pin).toBe('987654');
  });

  test('resets a non-string approvePin to empty and keeps a string one', () => {
    expect(normalise({ approvePin: 5 }).approvePin).toBe('');
    expect(normalise({ approvePin: '4321' }).approvePin).toBe('4321');
  });

  test('replaces bad colours with defaults and keeps good ones', () => {
    const bad = normalise({ accent: '#12', background: 'red' });
    expect(bad.accent).toBe(DEFAULT_CONFIG.accent);
    expect(bad.background).toBe(DEFAULT_CONFIG.background);
    const good = normalise({ accent: '#112233', background: '#445566' });
    expect(good.accent).toBe('#112233');
    expect(good.background).toBe('#445566');
  });

  test('replaces non-array videos and groups with defaults', () => {
    const c = normalise({ videos: 'x', groups: { a: 1 } });
    expect(c.videos).toEqual(DEFAULT_CONFIG.videos);
    expect(c.groups).toEqual(DEFAULT_CONFIG.groups);
  });

  test('shows the guide by default, also for configs saved before the setting', () => {
    expect(DEFAULT_CONFIG.showGuide).toBe(true);
    expect(normalise({ title: 'Saved' }).showGuide).toBe(true);
    expect(normalise({ showGuide: 'no' }).showGuide).toBe(true);
  });

  test('keeps a saved showGuide of false', () => {
    expect(normalise({ showGuide: false }).showGuide).toBe(false);
  });
});
