import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fake = (name: string) => fileURLToPath(new URL(`./test/fakes/${name}.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      'expo-sqlite': fake('expo-sqlite'),
      expo: fake('expo'),
      'expo-audio': fake('expo-audio'),
      'expo-speech-recognition': fake('expo-speech-recognition'),
      'expo-file-system': fake('expo-file-system'),
      'react-native': fake('react-native'),
      'expo-location/next': fake('expo-location-next'),
    },
  },
});
