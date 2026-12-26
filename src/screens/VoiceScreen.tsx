import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Choices, Page, Section, Title, Toggle } from '../components/ui';
import { chooseHeadset, setTesting, sync, useHandsFree, type HeadsetChoice } from '../handsFree';
import { commands } from '../lib/commands';
import { downloadSpeech, listen, speechSupport, useListening } from '../listening';
import { phone } from '../platform/phone';
import { themed } from '../theme';

const GROUPS = [...new Set(commands.map((c) => c.group))];
// "Stop talking" is checked first but reads better after "Talk".
const shown = [...commands].sort((a, b) => Number(a.id === 'talkOff') - Number(b.id === 'talkOff'));

const BUTTONS: { id: HeadsetChoice; name: string }[] = [
  { id: 'off', name: 'Off' },
  { id: 'previous', name: 'Previous' },
  { id: 'next', name: 'Next' },
  { id: 'playPause', name: 'Play/pause' },
];

/** A place to try voice commands. The same button is on the running screen. */
export function VoiceScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { status, heard, command, reply } = useListening();
  const [support] = useState(speechSupport);
  const [message, setMessage] = useState<string | null>(null);
  const { headset, pressed, presses } = useHandsFree();
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    setTesting(true);
    return () => setTesting(false);
  }, []);
  const known = commands.find((c) => c.id === command);

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Title>Voice commands</Title>
        <Text style={styles.body}>
          {support === 'none'
            ? 'This phone has no speech recognition switched on. Installing or enabling the Google app usually fixes it.'
            : 'Press Speak, wait for the music to go down, and say one of the commands below in English.'}
        </Text>

        <View accessibilityLiveRegion="polite" style={styles.result}>
          <Text style={styles.heard}>{status === 'listening' ? heard || 'Listening…' : heard ? `“${heard}”` : 'Nothing said yet'}</Text>
          {known && <Text style={styles.body}>Understood as: {known.say}</Text>}
          {reply && <Text style={styles.reply}>{reply}</Text>}
        </View>

        <Section title="Big button on the lock screen">
          <Toggle
            setting="lockButton"
            label="Show it during a run"
            about="Lock the phone while this app is open. When you wake it, one big button fills the screen."
            onChange={() => sync()}
          />
          <Text style={styles.body}>
            Xiaomi phones block this until you allow it. Open the permissions, find “Show on Lock screen” and turn it on. Then
            lock and wake the phone here to try it.
          </Text>
          <Button kind="outline" label="Open permissions" onPress={() => phone.openLockScreenPermission()} />
        </Section>

        <Section title="Headphone button">
          <Text style={styles.body}>
            Choose the button that starts a command during a run. On many wireless earbuds, a double press sends Next and a
            triple press sends Previous. Your choice no longer controls the music while you run.
          </Text>
          <Choices value={headset} options={BUTTONS} onChoose={(id) => chooseHeadset(id).then(setAllowed)} />
          {!allowed && <Text style={styles.reply}>The app isn’t allowed to use the microphone. Turn it on in the app’s settings.</Text>}
          <View accessibilityLiveRegion="polite" style={[styles.result, { minHeight: 0, marginVertical: 0 }]}>
            <Text style={styles.heard}>
              {pressed ? `${BUTTONS.find((b) => b.id === pressed)!.name}${presses > 1 ? `, press ${presses}` : ''}` : 'Press a button on your headphones'}
            </Text>
            <Text style={styles.body}>
              {!pressed
                ? 'The button that arrives shows up here.'
                : pressed === headset
                  ? 'This one starts listening.'
                  : 'This one isn’t your chosen button.'}
            </Text>
          </View>
        </Section>

        <Section title="Several commands in a row">
          <Toggle
            setting="keepListening"
            label="Keep listening"
            about="After a command it goes on listening, so one press is enough for several. It stops when you say “stop listening”, press again, or say nothing for 8 seconds."
          />
        </Section>

        {GROUPS.map((group) => (
          <Section key={group} title={group}>
            {shown
              .filter((c) => c.group === group)
              .map((c) => (
                <View key={c.id} style={{ gap: 2 }}>
                  <Text style={styles.say}>{c.say}</Text>
                  <Text style={styles.soft}>{c.does}</Text>
                </View>
              ))}
          </Section>
        ))}

        <Section title="On this phone">
          <Text style={styles.body}>
            {support === 'offline'
              ? 'This phone can recognise speech by itself. Download English to use commands without internet.'
              : support === 'online'
                ? 'Your phone’s speech service does the listening. It may need internet.'
                : 'No speech service found.'}
          </Text>
          {support === 'offline' && (
            <Button
              kind="outline"
              label="Download English speech"
              onPress={() =>
                downloadSpeech().then(
                  () => setMessage('Android is taking care of the download.'),
                  (e) => setMessage(`Couldn’t start the download: ${e?.message ?? e}`),
                )
              }
            />
          )}
          {message && <Text style={styles.body}>{message}</Text>}
        </Section>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {support !== 'none' && <Button label={status === 'listening' ? 'Cancel' : 'Speak'} onPress={listen} />}
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.soft },
  result: { backgroundColor: colors.field, borderRadius: 12, padding: 16, marginVertical: 16, gap: 6, minHeight: 100 },
  heard: { fontFamily: fonts.textBold, fontSize: 22, lineHeight: 28, color: colors.ink },
  reply: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.accent },
  say: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  soft: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: colors.soft },
}));
