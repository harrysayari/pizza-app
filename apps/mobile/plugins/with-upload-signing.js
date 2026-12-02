// Spec 008 T086 (Play release): signs the release build with the upload key when Gradle is run
// with -PdoughUpload (npm run mobile:bundle does this). Otherwise the release build stays signed
// with the debug key, so `npm run mobile:install` keeps updating the copy already on the phone.
// The key and its passwords never enter the repo: they are read from ~/.gradle/gradle.properties
// (DOUGH_UPLOAD_STORE_FILE, DOUGH_UPLOAD_STORE_PASSWORD, DOUGH_UPLOAD_KEY_ALIAS,
// DOUGH_UPLOAD_KEY_PASSWORD), see specs/008-android-app/release/play-listing.md.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// with-upload-signing';

const UPLOAD_CONFIG = `
        ${MARK}
        if (project.hasProperty('doughUpload')) {
            upload {
                storeFile file(project.property('DOUGH_UPLOAD_STORE_FILE'))
                storePassword project.property('DOUGH_UPLOAD_STORE_PASSWORD')
                keyAlias project.property('DOUGH_UPLOAD_KEY_ALIAS')
                keyPassword project.property('DOUGH_UPLOAD_KEY_PASSWORD')
            }
        }`;

const RELEASE_SIGNING = /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/;

function addUploadSigning(gradle) {
  if (gradle.includes(MARK)) return gradle;
  if (!gradle.includes('signingConfigs {') || !RELEASE_SIGNING.test(gradle)) {
    throw new Error('with-upload-signing: app/build.gradle no longer has the expected signing blocks');
  }
  return gradle
    .replace('signingConfigs {', `signingConfigs {${UPLOAD_CONFIG}`)
    .replace(
      RELEASE_SIGNING,
      "$1signingConfig project.hasProperty('doughUpload') ? signingConfigs.upload : signingConfigs.debug",
    );
}

function withUploadSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addUploadSigning(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withUploadSigning;
module.exports.addUploadSigning = addUploadSigning;
