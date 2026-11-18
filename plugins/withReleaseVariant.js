const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

// Debug builds still need INTERNET to reach Metro, so it is removed only from release.
const RELEASE_MANIFEST = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
</manifest>
`;

const RELEASE_ABIS = 'armeabi-v7a,arm64-v8a';

/**
 * Release-only Android settings: a manifest overlay that drops INTERNET, and ARM-only
 * native libraries (Fire and other Android tablets are ARM; `expo run:android` overrides
 * the ABI list for debug builds).
 */
module.exports = function withReleaseVariant(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/release');
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(path.join(dir, 'AndroidManifest.xml'), RELEASE_MANIFEST);
      return cfg;
    },
  ]);
  return withGradleProperties(config, (cfg) => {
    const item = cfg.modResults.find(
      (p) => p.type === 'property' && p.key === 'reactNativeArchitectures',
    );
    if (item) item.value = RELEASE_ABIS;
    else
      cfg.modResults.push({
        type: 'property',
        key: 'reactNativeArchitectures',
        value: RELEASE_ABIS,
      });
    return cfg;
  });
};
