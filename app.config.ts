import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Sanderling',
  slug: 'running-app',
  version: '0.9.3',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#20232C',
  platforms: ['android', 'web'],
  android: {
    // Never shown. Changing it makes Android see another app, without your runs, so back up first.
    // Permanent once the app is on Google Play.
    package: 'com.vkingen.runningapp',
    versionCode: Number(process.env.BUILD_NUMBER ?? 1),
    // Added by the template, not used here.
    blockedPermissions: [
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
    ],
    adaptiveIcon: {
      backgroundColor: '#20232C',
      foregroundImage: './assets/adaptive-foreground.png',
      monochromeImage: './assets/adaptive-monochrome.png',
    },
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    ['expo-location', { isAndroidForegroundServiceEnabled: true, androidForegroundServiceIcon: './assets/notification.png' }],
    '@maplibre/maplibre-react-native',
    ['expo-audio', { recordAudioAndroid: false, enableBackgroundPlayback: true }],
    ['expo-media-library', { granularPermissions: ['audio'] }],
    'expo-speech-recognition',
    'expo-sqlite',
    'expo-font',
    'expo-status-bar',
  ],
};

export default config;
