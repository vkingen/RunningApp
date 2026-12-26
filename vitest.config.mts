import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fake = (name: string) => fileURLToPath(new URL(`./test/fakes/${name}.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      'expo-sqlite': fake('expo-sqlite'),
      'expo-speech': fake('expo-speech'),
      'expo-location/next': fake('expo-location-next'),
    },
  },
});
