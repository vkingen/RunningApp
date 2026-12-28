import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { explain, type VoiceTry } from '../lib/voiceLog';
import { downloadSpeech, lookForOfflineSpeech, useListening, voiceTries } from '../listening';
import { openAppSettings } from '../platform/settings';
import { themed } from '../theme';
import { Button } from './ui';

const time = (t: number) => {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
const WAYS = { onPhone: 'on the phone', recorded: 'recorded by the app', normal: 'speech service' };

/** Helps to find out what stops voice commands with the screen off. */
export function ScreenOffCheck() {
  const styles = useStyles();
  const { status } = useListening();
  const [tries, setTries] = useState<VoiceTry[]>(voiceTries);
  const [offline, setOffline] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => void lookForOfflineSpeech().then(setOffline), []);
  useEffect(() => setTries(voiceTries()), [status]);
  const [last] = tries;
  const english = offline.includes('en-US');
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.body}>
        To test: stay on this page, turn the screen off, press your headphone button, wait for the tone and say “how far”.
        Then turn the screen on and read here what happened.
      </Text>
      <View style={styles.result} accessibilityLiveRegion="polite">
        <Text style={styles.bold}>
          {last ? explain(last) : 'No press has reached the app with the screen off yet.'}
        </Text>
        {last && (
          <Text style={styles.small}>
            {time(last.t)}. Microphone {last.microphone}. {last.attempts.map((a) => `${WAYS[a.way]}: ${a.problem ?? 'no error'}${a.loudest === null ? '' : `, sound ${a.loudest.toFixed(0)}`}`).join('. ')}.
          </Text>
        )}
      </View>
      <Text style={styles.bold}>Settings that matter on your phone</Text>
      <Text style={styles.body}>
        1. For Sanderling: set Battery saver to No restrictions, turn on Background autostart, and allow the microphone.{'\n'}
        2. For the Google app and for Speech Recognition & Synthesis: also set Battery saver to No restrictions, and allow the microphone.{'\n'}
        3. {english ? 'English speech is on your phone, so no internet is needed.' : 'Download English speech, so it works without internet.'}
      </Text>
      <Button kind="outline" label="Open Sanderling’s settings" onPress={() => openAppSettings()} />
      {!english && (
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
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.soft },
  bold: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: colors.soft },
  result: { backgroundColor: colors.bg, borderRadius: 12, padding: 14, gap: 6 },
}));
