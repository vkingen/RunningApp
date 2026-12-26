import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'RunningApp',
  slug: 'running-app',
  version: '0.5.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#E8ECE9',
  platforms: ['android', 'web'],
  android: {
    // Permanent once the app is on Google Play, so change it before then if you want another name.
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
      backgroundColor: '#1F5C4A',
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
