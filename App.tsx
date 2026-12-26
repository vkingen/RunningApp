import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getSetting, recalculateOldRuns } from './src/db';
import { initRecorder, useRecorder } from './src/recorder';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { RunsScreen } from './src/screens/RunsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { MapScreen, SummaryScreen } from './src/screens/SummaryScreen';
import { colors } from './src/theme';

type Screen =
  | { name: 'record' | 'setup' | 'settings' | 'progress' | 'runs' }
  | { name: 'summary' | 'map'; runId: number };

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    Barlow_500Medium,
    Barlow_600SemiBold,
  });
  // The screens you came through, so Back always returns to the previous one.
  const [stack, setStack] = useState<Screen[]>(() => [
    { name: 'record' },
    ...(getSetting('setupDone') ? [] : [{ name: 'setup' } as const]),
  ]);
  const screen = stack[stack.length - 1];
  const open = (next: Screen) => setStack((s) => [...s, next]);
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const { status } = useRecorder();

  useEffect(() => {
    initRecorder();
    // Runs from version 0.1 get their records here.
    recalculateOldRuns();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length === 1 || (screen.name === 'setup' && !getSetting('setupDone'))) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [stack]);

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.track }} />;

  const onTrack = screen.name === 'record' && status !== 'paused';
  return (
    <SafeAreaProvider>
      <StatusBar style={onTrack ? 'light' : 'dark'} />
      {screen.name === 'record' && (
        <RecordScreen
          onRuns={() => open({ name: 'runs' })}
          onProgress={() => open({ name: 'progress' })}
          onSettings={() => open({ name: 'settings' })}
          onSetup={() => open({ name: 'setup' })}
          onFinished={(runId) => open({ name: 'summary', runId })}
        />
      )}
      {screen.name === 'setup' && <SetupScreen onDone={back} />}
      {screen.name === 'settings' && <SettingsScreen onBack={back} onSetup={() => open({ name: 'setup' })} />}
      {screen.name === 'progress' && <ProgressScreen onBack={back} onOpen={(runId) => open({ name: 'summary', runId })} />}
      {screen.name === 'runs' && <RunsScreen onBack={back} onOpen={(runId) => open({ name: 'summary', runId })} />}
      {screen.name === 'summary' && (
        <SummaryScreen
          runId={screen.runId}
          onClose={back}
          onSetup={() => open({ name: 'setup' })}
          onMap={() => open({ name: 'map', runId: screen.runId })}
        />
      )}
      {screen.name === 'map' && <MapScreen runId={screen.runId} onBack={back} />}
    </SafeAreaProvider>
  );
}
