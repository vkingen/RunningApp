import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'RunningApp',
  slug: 'running-app',
  version: '0.3.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#1B3FD1',
  platforms: ['android'],
  android: {
    // Permanent once the app is on Google Play, so change it before then if you want another name.
    package: 'com.vkingen.runningapp',
    versionCode: Number(process.env.BUILD_NUMBER ?? 1),
    // Added by the template, not used here.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
    adaptiveIcon: {
      backgroundColor: '#1B3FD1',
      foregroundImage: './assets/adaptive-foreground.png',
      monochromeImage: './assets/adaptive-monochrome.png',
    },
  },
  plugins: [
    ['expo-location', { isAndroidForegroundServiceEnabled: true, androidForegroundServiceIcon: './assets/notification.png' }],
    '@maplibre/maplibre-react-native',
    'expo-sqlite',
    'expo-font',
    'expo-status-bar',
  ],
};

export default config;
