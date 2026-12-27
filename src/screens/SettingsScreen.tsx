import { useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Button, Choices, Page, Section, Stepper, Title, Toggle } from '../components/ui';
import { version } from '../../package.json';
import { getSetting } from '../db';
import { pickAndRestore, shareBackup } from '../files';
import { formatDate } from '../lib/format';
import { quietMusic, setEar, setQuietMusic, useMusic, type Ear } from '../music';
import { themed, useLook } from '../theme';
import { speak, stopSpeaking } from '../voice';

type Props = { onBack: () => void; onSetup: () => void; onVoice: () => void; onLook: () => void };

export function SettingsScreen({ onBack, onSetup, onVoice, onLook }: Props) {
  const look = useLook();
  const styles = useStyles();
  useMusic();
  const ear = (getSetting('ear') ?? 'both') as Ear;
  const [quiet, setQuiet] = useState(quietMusic);
  const [message, setMessage] = useState<string | null>(null);
  const [trying, setTrying] = useState(false);
  const tryVoice = async () => {
    if (trying) return stopSpeaking();
    setTrying(true);
    await speak('2 kilometres. Time, 11 minutes 4 seconds. Last kilometre, 5 minutes 31 seconds.');
    setTrying(false);
  };
  const [busy, setBusy] = useState(false);
  const [lastBackup, setLastBackup] = useState(() => getSetting('lastBackup'));

  const run = async (task: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setMessage('Working…');
    // Let "Working…" appear before the heavy part starts.
    await new Promise((r) => setTimeout(r, 50));
    try {
      setMessage(await task());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const backUp = () =>
    run(async () => {
      await shareBackup();
      setLastBackup(getSetting('lastBackup'));
      return null;
    });
  const restore = () =>
    run(async () => {
      const result = await pickAndRestore();
      if (!result) return null;
      const { added, skipped } = result;
      return `${added} ${added === 1 ? 'run' : 'runs'} added.${skipped ? ` ${skipped} already here.` : ''}`;
    });

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Title>Settings</Title>
        <Section title="While running">
          <Toggle setting="autoPause" label="Auto-pause" about="Stops the clock while you stand still. Applies from your next run." />
          <Toggle setting="voice" label="Voice each kilometre" about="Says your time and pace after every kilometre." />
          <Button
            kind="outline"
            label={trying ? 'Stop the voice' : 'Try the voice'}
            onPress={tryVoice}
          />
          <Toggle setting="directions" label="Spoken directions" about="Says each turn when you follow a route." />
          <Toggle setting="lit" label="Stay on streets" about="Routes avoid paths through parks and along water, which are often unlit." />
          <Button kind="outline" label="Voice and headphones settings" onPress={onVoice} />
        </Section>

        <Section title="Sound in">
          <Choices
            value={ear}
            options={[
              { id: 'both', name: 'Both ears' },
              { id: 'left', name: 'Left' },
              { id: 'right', name: 'Right' },
            ]}
            onChoose={setEar}
          />
          <Text style={styles.body}>
            One ear plays the whole song, with both sides mixed together, and leaves the other free for traffic and company.
          </Text>
        </Section>

        <Section title="Music while the app listens or speaks">
          <Stepper
            name="music volume"
            text={quiet === 0 ? 'Silent' : `${Math.round(quiet * 100)}%`}
            onChange={(by) => {
              const next = Math.min(1, Math.max(0, Math.round(quiet * 10 + by) / 10));
              setQuiet(next);
              setQuietMusic(next);
            }}
          />
          <Text style={styles.body}>Lower makes it easier for the phone to understand you.</Text>
        </Section>

        <Section title="Look">
          <Button kind="outline" label="Change the look" onPress={onLook} />
          <Text style={styles.body}>Now: {look.name}</Text>
        </Section>

        <Section title="Backup">
          <Text style={styles.body}>
            Your runs exist only on this phone. Save a backup to Google Drive, email or another place outside it.
          </Text>
          <Text style={styles.body}>
            {lastBackup ? `Last backup started ${formatDate(Number(lastBackup))}.` : 'You haven’t made a backup yet.'}
          </Text>
          <Button label="Back up all runs" onPress={backUp} />
          <Button kind="outline" label="Restore from a backup" onPress={restore} />
          {message && (
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {message}
            </Text>
          )}
        </Section>

        <Section title="The map">
          <Text style={styles.body}>
            The map and the streets come from OpenFreeMap, © OpenMapTiles, with data from © OpenStreetMap contributors.
          </Text>
          <Button kind="outline" label="About OpenStreetMap" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')} />
          <Button kind="text" label="About OpenMapTiles" onPress={() => Linking.openURL('https://openmaptiles.org/')} />
        </Section>

        <Section title="Phone">
          <Button kind="outline" label="Phone setup" onPress={onSetup} />
          <Text style={styles.body}>Sanderling {version}</Text>
        </Section>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft },
  message: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 22, color: colors.ink, backgroundColor: colors.field, borderRadius: 12, padding: 14 },
}));
