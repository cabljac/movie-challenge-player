import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { type Config, DEFAULT_CONFIG, type StoredFile } from '../../../src/config';
import { fileExists, importFile, removeFile } from '../../../src/files';
import { Settings } from '../../../src/screens/Settings';

jest.mock('../../../src/files');

const mockFileExists = jest.mocked(fileExists);
const mockImportFile = jest.mocked(importFile);

const file = (name: string): StoredFile => ({ uri: `file:///app/${name}`, name });

const readyConfig: Config = {
  ...DEFAULT_CONFIG,
  pin: '9876',
  videos: DEFAULT_CONFIG.videos.map((v) => ({ ...v, file: file(`${v.id}.mp4`) })),
};

let alertSpy: jest.SpyInstance;
let onSave: jest.Mock<void, [Config]>;
let onClose: jest.Mock<void, []>;

beforeEach(() => {
  jest.mocked(removeFile).mockReset();
  mockImportFile.mockReset();
  mockFileExists.mockReset().mockImplementation((f): f is StoredFile => !!f);
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  onSave = jest.fn();
  onClose = jest.fn();
});

const renderSettings = (config: Config = readyConfig) =>
  render(<Settings config={config} onSave={onSave} onClose={onClose} />);

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getAllByLabelText(label)[0], text);

const lastAlertButton = (text: string): AlertButton => {
  const buttons = alertSpy.mock.calls.at(-1)?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((b) => b.text === text);
  if (!button) throw new Error(`No "${text}" button in the last alert`);
  return button;
};

const press = async (testID: string) => fireEvent.press(screen.getByTestId(testID));

const lastSaved = (): Config => {
  const call = onSave.mock.calls.at(-1);
  if (!call) throw new Error('onSave was not called');
  return call[0];
};

describe('immediate saves keep only valid draft fields', () => {
  test('removing the logo does not store an invalid colour', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await type('Button colour', '#12');
    await press('settings-logo-remove');
    expect(lastSaved().logo).toBeNull();
    expect(lastSaved().accent).toBe(DEFAULT_CONFIG.accent);
  });

  test('removing the logo does not store an invalid background colour', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await type('Background colour', 'red');
    await press('settings-logo-remove');
    expect(lastSaved().background).toBe(DEFAULT_CONFIG.background);
  });

  test('deleting a video does not store a blank video name', async () => {
    await renderSettings();
    await type('Video name', '   ');
    await press('video-uncensored-delete');
    await act(async () => lastAlertButton('Remove').onPress?.());
    const saved = lastSaved();
    expect(saved.videos.map((v) => v.id)).toEqual(['cartoon', 'censored']);
    expect(saved.videos[0].name).toBe('Cartoon');
  });

  test('deleting a video does not store a blank group label', async () => {
    await renderSettings();
    await type('Age group label', '');
    await press('video-uncensored-delete');
    await act(async () => lastAlertButton('Remove').onPress?.());
    expect(lastSaved().groups[0].label).toBe('Under 13');
  });

  test('a half-typed PIN is not stored either', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await type('Settings PIN (opens this screen, also approves videos)', '12');
    await press('settings-logo-remove');
    expect(lastSaved().pin).toBe('9876');
  });

  test('valid edits to other fields are still saved', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await type('Title', 'New title');
    await type('Button colour', '#abcdef');
    await press('settings-logo-remove');
    expect(lastSaved()).toMatchObject({ title: 'New title', accent: '#abcdef' });
  });

  test('a new unsaved video with a blank name gets a placeholder name', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await fireEvent.press(screen.getByText('+ Add video (e.g. special event)'));
    const input = screen.getAllByLabelText('Video name').at(-1)!;
    await fireEvent.changeText(input, '');
    await press('settings-logo-remove');
    expect(lastSaved().videos.at(-1)?.name.trim()).not.toBe('');
  });
});

describe('immediate saves fall back to the last saved config', () => {
  const deleteAllGroups = async () => {
    for (const id of ['g1', 'g2', 'g3']) {
      await press(`group-${id}-delete`);
      await act(async () => lastAlertButton('Remove').onPress?.());
    }
  };

  test('deleting every age group then removing the logo keeps the saved groups', async () => {
    await renderSettings({ ...readyConfig, logo: file('logo.png') });
    await deleteAllGroups();
    await press('settings-logo-remove');
    expect(lastSaved().groups).toEqual(readyConfig.groups);
  });

  test('each immediate save falls back to the config saved before it', async () => {
    const start = { ...readyConfig, logo: file('logo.png') };
    const { rerender } = await renderSettings(start);
    await type('Button colour', '#12');
    await press('settings-logo-remove');
    expect(lastSaved().accent).toBe(DEFAULT_CONFIG.accent);

    const saved = { ...lastSaved(), accent: '#abcdef' };
    await rerender(<Settings config={saved} onSave={onSave} onClose={onClose} />);
    await type('Button colour', '#zz');
    await press('video-uncensored-delete');
    await act(async () => lastAlertButton('Remove').onPress?.());
    expect(lastSaved().accent).toBe('#abcdef');
  });
});

describe('deleting an age group', () => {
  test('asks for confirmation before removing', async () => {
    await renderSettings();
    await press('group-g1-delete');
    expect(alertSpy).toHaveBeenCalledWith('Remove age group?', 'Under 13', expect.any(Array));
    expect(screen.getByTestId('group-edit-g1')).toBeOnTheScreen();
  });

  test('keeps the group when cancelled', async () => {
    await renderSettings();
    await press('group-g1-delete');
    await act(async () => lastAlertButton('Cancel').onPress?.());
    expect(screen.getByTestId('group-edit-g1')).toBeOnTheScreen();
  });

  test('removes the group when confirmed', async () => {
    await renderSettings();
    await press('group-g1-delete');
    await act(async () => lastAlertButton('Remove').onPress?.());
    expect(screen.queryByTestId('group-edit-g1')).not.toBeOnTheScreen();
    expect(screen.getByTestId('group-edit-g2')).toBeOnTheScreen();
  });
});

describe('busy overlay', () => {
  const deferImport = () => {
    let resolve: (f: StoredFile | null) => void = () => {};
    mockImportFile.mockReturnValue(new Promise((r) => (resolve = r)));
    return () => resolve(null);
  };

  test('says "Importing video…" while importing a video', async () => {
    const finish = deferImport();
    await renderSettings();
    const pressed = press('video-cartoon-pick');
    await screen.findByTestId('settings-busy');
    expect(screen.getByTestId('settings-busy')).toBeOnTheScreen();
    expect(screen.getByText('Importing video…')).toBeOnTheScreen();
    finish();
    await pressed;
  });

  test('says "Importing logo…" while importing a logo', async () => {
    const finish = deferImport();
    await renderSettings();
    const pressed = press('settings-logo-pick');
    await screen.findByTestId('settings-busy');
    expect(screen.getByText('Importing logo…')).toBeOnTheScreen();
    expect(screen.queryByText('Importing video…')).not.toBeOnTheScreen();
    finish();
    await pressed;
  });

  test('hides the overlay once the import finishes', async () => {
    mockImportFile.mockResolvedValue(null);
    await renderSettings();
    await press('settings-logo-pick');
    expect(screen.queryByTestId('settings-busy')).not.toBeOnTheScreen();
  });
});

describe('Save & close validation', () => {
  const PIN_LABEL = 'Settings PIN (opens this screen, also approves videos)';
  const APPROVE_LABEL = "Approval PIN (optional: only approves videos, can't open settings)";

  const expectBlocked = (title: string) => {
    expect(alertSpy).toHaveBeenCalledWith(title, expect.any(String));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  };

  test('rejects a PIN shorter than 4 digits', async () => {
    await renderSettings();
    await type(PIN_LABEL, '123');
    await press('settings-save');
    expectBlocked('PIN too short');
  });

  test('rejects a bad hex colour', async () => {
    await renderSettings();
    await type('Button colour', '#12');
    await press('settings-save');
    expectBlocked('Colours');
  });

  test('rejects an approval PIN equal to the settings PIN', async () => {
    await renderSettings();
    await type(APPROVE_LABEL, '9876');
    await press('settings-save');
    expectBlocked('Approval PIN');
  });

  test('rejects an approval PIN shorter than 4 digits', async () => {
    await renderSettings();
    await type(APPROVE_LABEL, '12');
    await press('settings-save');
    expectBlocked('Approval PIN');
  });

  test('accepts an empty approval PIN', async () => {
    await renderSettings();
    await press('settings-save');
    expect(onSave).toHaveBeenCalled();
  });

  test('rejects having no age groups', async () => {
    await renderSettings({ ...readyConfig, groups: [] });
    await press('settings-save');
    expectBlocked('No age groups');
  });

  test('rejects a blank age group name', async () => {
    await renderSettings();
    await type('Age group label', '  ');
    await press('settings-save');
    expectBlocked('Missing names');
  });

  test('rejects a blank video name', async () => {
    await renderSettings();
    await type('Video name', '');
    await press('settings-save');
    expectBlocked('Missing names');
  });

  describe('"Check before saving" warnings', () => {
    const warning = () => alertSpy.mock.calls.at(-1)?.[1] as string;

    test('warns about the default PIN', async () => {
      await renderSettings({ ...readyConfig, pin: '1234' });
      await press('settings-save');
      expect(alertSpy).toHaveBeenCalledWith('Check before saving', expect.any(String), [
        expect.objectContaining({ text: 'Keep editing' }),
        expect.objectContaining({ text: 'Save' }),
      ]);
      expect(warning()).toContain('The PIN is still 1234');
      expect(onSave).not.toHaveBeenCalled();
    });

    test('warns about an unassigned group', async () => {
      await renderSettings({
        ...readyConfig,
        groups: [{ id: 'g1', label: 'Teens', videoId: null }],
      });
      await press('settings-save');
      expect(warning()).toContain("Teens won't play anything");
      expect(onSave).not.toHaveBeenCalled();
    });

    test('warns about a missing file', async () => {
      mockFileExists.mockImplementation((f): f is StoredFile => !!f && f.name !== 'censored.mp4');
      await renderSettings();
      await press('settings-save');
      expect(warning()).toContain('No file chosen yet for: Censored.');
      expect(onSave).not.toHaveBeenCalled();
    });

    test('"Keep editing" does not save', async () => {
      await renderSettings({ ...readyConfig, pin: '1234' });
      await press('settings-save');
      await act(async () => lastAlertButton('Keep editing').onPress?.());
      expect(onSave).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    test('"Save" saves and closes', async () => {
      await renderSettings({ ...readyConfig, pin: '1234' });
      await press('settings-save');
      await act(async () => lastAlertButton('Save').onPress?.());
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  test('the guide switch is saved', async () => {
    await renderSettings();
    await fireEvent(
      screen.getByLabelText('Show the guide when the app opens'),
      'valueChange',
      false,
    );
    await press('settings-save');
    expect(lastSaved().showGuide).toBe(false);
  });

  test('happy path saves the draft, then closes', async () => {
    await renderSettings();
    await type('Title', 'Event day');
    await press('settings-save');
    expect(alertSpy).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(lastSaved()).toMatchObject({ title: 'Event day', pin: '9876' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
  });
});
