import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Page, Section, Title } from '../components/ui';
import { version } from '../../package.json';
import { getSetting, isOn, setSetting } from '../db';
import { pickAndRestore, shareBackup } from '../files';
import { formatDate } from '../lib/format';
import { colors, fonts } from '../theme';
import { speak } from '../voice';

export function SettingsScreen({ onBack, onSetup }: { onBack: () => void; onSetup: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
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
            label="Try the voice"
            onPress={() => speak('2 kilometres. Time, 11 minutes 4 seconds. Last kilometre, 5 minutes 31 seconds.')}
          />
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

        <Section title="Phone">
          <Button kind="outline" label="Phone setup" onPress={onSetup} />
          <Text style={styles.body}>RunningApp {version}</Text>
        </Section>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

function Toggle({ setting, label, about }: { setting: 'autoPause' | 'voice'; label: string; about: string }) {
  const [on, setOn] = useState(() => isOn(setting));
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.body}>{about}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={on}
        onValueChange={(v) => {
          setOn(v);
          setSetting(setting, v ? '1' : '0');
        }}
        trackColor={{ true: colors.track, false: colors.line }}
        thumbColor={colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 4 },
  label: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.inkSoft },
  message: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 22, color: colors.ink, backgroundColor: colors.flag, borderRadius: 12, padding: 14 },
});
