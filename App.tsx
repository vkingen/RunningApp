import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getSetting, listRuns, type SavedRun } from './src/db';
import { initRecorder, useRecorder } from './src/recorder';
import { RecordScreen } from './src/screens/RecordScreen';
import { RunsScreen } from './src/screens/RunsScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { colors } from './src/theme';

type Screen =
  | { name: 'record' }
  | { name: 'setup' }
  | { name: 'runs' }
  | { name: 'summary'; run: SavedRun; from: 'record' | 'runs' };

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    Barlow_500Medium,
    Barlow_600SemiBold,
  });
  const [screen, setScreen] = useState<Screen>(() =>
    getSetting('setupDone') ? { name: 'record' } : { name: 'setup' },
  );
  const { status } = useRecorder();

  useEffect(() => {
    initRecorder();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'record') return false;
      if (screen.name === 'setup' && !getSetting('setupDone')) return false;
      setScreen(screen.name === 'summary' && screen.from === 'runs' ? { name: 'runs' } : { name: 'record' });
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.track }} />;

  const home = () => setScreen({ name: 'record' });
  const onTrack = screen.name === 'record' && status !== 'paused';
  return (
    <SafeAreaProvider>
      <StatusBar style={onTrack ? 'light' : 'dark'} />
      {screen.name === 'record' && (
        <RecordScreen
          onRuns={() => setScreen({ name: 'runs' })}
          onSetup={() => setScreen({ name: 'setup' })}
          onFinished={(id) => {
            const run = listRuns().find((r) => r.id === id);
            if (run) setScreen({ name: 'summary', run, from: 'record' });
          }}
        />
      )}
      {screen.name === 'setup' && <SetupScreen onDone={home} />}
      {screen.name === 'runs' && (
        <RunsScreen onBack={home} onOpen={(run) => setScreen({ name: 'summary', run, from: 'runs' })} />
      )}
      {screen.name === 'summary' && (
        <SummaryScreen
          run={screen.run}
          onClose={() => setScreen(screen.from === 'runs' ? { name: 'runs' } : { name: 'record' })}
          onSetup={() => setScreen({ name: 'setup' })}
        />
      )}
    </SafeAreaProvider>
  );
}
