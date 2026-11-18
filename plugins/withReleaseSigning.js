const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING = `
        release {
            def signingFile = file(System.getenv('MOVIE_PLAYER_SIGNING') ?: "\${System.getProperty('user.home')}/.config/movie-challenge-player/signing.properties")
            if (signingFile.exists()) {
                def signing = new Properties()
                signingFile.withInputStream { signing.load(it) }
                storeFile file(signing.getProperty('storeFile'))
                storePassword signing.getProperty('storePassword')
                keyAlias signing.getProperty('keyAlias')
                keyPassword signing.getProperty('keyPassword')
            } else if (gradle.startParameter.taskNames.any { it.toLowerCase().contains('release') }) {
                throw new GradleException("Release signing file not found: \${signingFile}. Run: pnpm setup:signing")
            }
        }`;

/**
 * Signs release builds with a keystore described by a properties file outside the repo.
 * Credentials are read when Gradle runs, so the generated `android/` holds no secrets.
 * Release tasks fail when the file is missing; debug builds don't need it.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes("System.getenv('MOVIE_PLAYER_SIGNING')")) return cfg;

    const signingConfigs = /signingConfigs \{\n/;
    const releaseType =
      /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!signingConfigs.test(src) || !releaseType.test(src)) {
      throw new Error('withReleaseSigning: app/build.gradle layout changed; update the plugin.');
    }
    src = src.replace(signingConfigs, (m) => `${m}${RELEASE_SIGNING.slice(1)}\n`);
    src = src.replace(releaseType, '$1signingConfig signingConfigs.release');
    cfg.modResults.contents = src;
    return cfg;
  });
};
