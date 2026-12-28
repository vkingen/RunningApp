import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { FamiljenGrotesk_500Medium } from '@expo-google-fonts/familjen-grotesk/500Medium';
import { FamiljenGrotesk_600SemiBold } from '@expo-google-fonts/familjen-grotesk/600SemiBold';
import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Saira_400Regular } from '@expo-google-fonts/saira/400Regular';
import { Saira_500Medium } from '@expo-google-fonts/saira/500Medium';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { Jost_300Light } from '@expo-google-fonts/jost/300Light';
import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular';
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getSetting, recalculateOldRuns } from './src/db';
import { Frame } from './src/platform/Frame';
import { prepareStorage, storageReady } from './src/platform/sqlite';
import { startHandsFree, useHandsFree } from './src/handsFree';
import { initRecorder, useRecorder } from './src/recorder';
import { GoalsScreen } from './src/screens/GoalsScreen';
import { LookScreen } from './src/screens/LookScreen';
import { MusicScreen } from './src/screens/MusicScreen';
import { AddMusicScreen, PlaylistScreen } from './src/screens/PlaylistScreen';
import { ArmScreen } from './src/screens/ArmScreen';
import type { Place } from './src/lib/geo';
import { NotesScreen, SpotScreen } from './src/screens/NotesScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { RemovedScreen } from './src/screens/RemovedScreen';
import { RouteScreen } from './src/screens/RouteScreen';
import { RunsScreen } from './src/screens/RunsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { ShareScreen } from './src/screens/ShareScreen';
import { StepsScreen } from './src/screens/StepsScreen';
import { VoiceScreen } from './src/screens/VoiceScreen';
import { MapScreen, SummaryScreen } from './src/screens/SummaryScreen';
import { LookProvider, useLook } from './src/theme';

type Screen =
  | { name: 'record' | 'setup' | 'settings' | 'progress' | 'runs' | 'music' | 'route' | 'steps' | 'voice' | 'goals' | 'removed' | 'look' | 'notes' }
  | { name: 'spot'; place: Place; title: string }
  | { name: 'summary' | 'map' | 'share'; runId: number }
  | { name: 'playlist' | 'addMusic'; id: number };

export default function App() {
  const [ready, setReady] = useState(storageReady);
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Jost_300Light,
    Jost_400Regular,
    Jost_500Medium,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    FamiljenGrotesk_500Medium,
    FamiljenGrotesk_600SemiBold,
    Gabarito_400Regular,
    Gabarito_600SemiBold,
    Onest_500Medium,
    Onest_600SemiBold,
    Saira_400Regular,
    Saira_500Medium,
  });
  useEffect(() => {
    if (!ready) prepareStorage().then(() => setReady(true));
  }, []);
  if (!ready || (!fontsLoaded && !fontError)) return null;
  return (
    <LookProvider>
      <Frame>
        <Screens />
      </Frame>
    </LookProvider>
  );
}

function Screens() {
  const { dark, design } = useLook();
  // The screens you came through, so Back always returns to the previous one.
  const [stack, setStack] = useState<Screen[]>(() => [
    { name: 'record' },
    ...(getSetting('setupDone') ? [] : [{ name: 'setup' } as const]),
  ]);
  const screen = stack[stack.length - 1];
  const open = (next: Screen) => setStack((s) => [...s, next]);
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const spot = (place: Place, title: string) => open({ name: 'spot', place, title });
  const { status } = useRecorder();
  const { armed } = useHandsFree();

  useEffect(() => {
    initRecorder();
    startHandsFree();
    // Runs from version 0.1 get their records here.
    recalculateOldRuns();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (armed) return true;
      if (stack.length === 1 || (screen.name === 'setup' && !getSetting('setupDone'))) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [stack, armed]);

  // While paused, the record screen swaps light and dark.
  const lightText = dark !== (!armed && screen.name === 'record' && status === 'paused' && design === 'classic');
  return (
    <SafeAreaProvider>
      <StatusBar style={lightText ? 'light' : 'dark'} />
      {/* The page stays open under the big button, so you return to where you were. */}
      <View style={{ flex: 1 }} importantForAccessibility={armed ? 'no-hide-descendants' : 'auto'}>
        {screen.name === 'record' && (
          <RecordScreen
            onRuns={() => open({ name: 'runs' })}
            onProgress={() => open({ name: 'progress' })}
            onMusic={() => open({ name: 'music' })}
            onRoute={() => open({ name: 'route' })}
            onSteps={() => open({ name: 'steps' })}
            onGoals={() => open({ name: 'goals' })}
            onNotes={() => open({ name: 'notes' })}
            onSettings={() => open({ name: 'settings' })}
            onSetup={() => open({ name: 'setup' })}
            onFinished={(runId) => open({ name: 'summary', runId })}
          />
        )}
        {screen.name === 'setup' && <SetupScreen onDone={back} />}
        {screen.name === 'settings' && (
          <SettingsScreen onBack={back} onSetup={() => open({ name: 'setup' })} onVoice={() => open({ name: 'voice' })} onLook={() => open({ name: 'look' })} />
        )}
        {screen.name === 'route' && <RouteScreen onBack={back} />}
        {screen.name === 'steps' && <StepsScreen onBack={back} />}
        {screen.name === 'goals' && (
          <GoalsScreen onBack={back} onSteps={() => open({ name: 'steps' })} onProgress={() => open({ name: 'progress' })} />
        )}
        {screen.name === 'voice' && <VoiceScreen onBack={back} />}
        {screen.name === 'music' && <MusicScreen onBack={back} onPlaylist={(id) => open({ name: 'playlist', id })} onRemoved={() => open({ name: 'removed' })} />}
        {screen.name === 'share' && <ShareScreen runId={screen.runId} onBack={back} />}
        {screen.name === 'notes' && <NotesScreen onBack={back} onSpot={spot} />}
        {screen.name === 'spot' && <SpotScreen place={screen.place} name={screen.title} onBack={back} />}
        {screen.name === 'look' && <LookScreen onBack={back} />}
        {screen.name === 'removed' && <RemovedScreen onBack={back} />}
        {screen.name === 'playlist' && (
          <PlaylistScreen id={screen.id} onBack={back} onAdd={() => open({ name: 'addMusic', id: screen.id })} />
        )}
        {screen.name === 'addMusic' && <AddMusicScreen id={screen.id} onBack={back} />}
        {screen.name === 'progress' && <ProgressScreen onBack={back} onOpen={(runId) => open({ name: 'summary', runId })} />}
        {screen.name === 'runs' && <RunsScreen onBack={back} onOpen={(runId) => open({ name: 'summary', runId })} />}
        {screen.name === 'summary' && (
          <SummaryScreen
            runId={screen.runId}
            onClose={back}
            onSetup={() => open({ name: 'setup' })}
            onRunAgain={() => setStack([{ name: 'record' }])}
            onSpot={spot}
            onShare={() => open({ name: 'share', runId: screen.runId })}
            onMap={() => open({ name: 'map', runId: screen.runId })}
          />
        )}
        {screen.name === 'map' && <MapScreen runId={screen.runId} onBack={back} />}
      </View>
      {armed && (
        <View style={StyleSheet.absoluteFill}>
          <ArmScreen />
        </View>
      )}
    </SafeAreaProvider>
  );
}
