import { useState } from 'react';
import { Text, View } from 'react-native';
import { chooseButton, noButton, stopChoosing, useHandsFree } from '../handsFree';
import { buttonNames } from '../lib/gestures';
import { themed } from '../theme';
import { Button } from './ui';

const RESULTS = {
  chosen: 'Got it. Press that button again to try it.',
  nothing: 'Nothing reached the phone. The headphones may keep that button to themselves. Try another one.',
  stopped: null,
  notAllowed: 'The app isn’t allowed to use the microphone. Turn it on in the app’s settings.',
};

/** One setting: which headphone button starts a voice command. You choose it by pressing it. */
export function HeadsetControls() {
  const styles = useStyles();
  const { button, choosing } = useHandsFree();
  const [message, setMessage] = useState<string | null>(null);
  const choose = async () => {
    setMessage(null);
    setMessage(RESULTS[await chooseButton()]);
  };
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text style={styles.body}>This button starts a voice command:</Text>
        <Text style={styles.name}>{choosing ? 'Press it on your headphones now…' : button ? buttonNames[button] : 'None'}</Text>
      </View>
      <Button kind={choosing ? 'outline' : 'solid'} label={choosing ? 'Cancel' : button ? 'Choose another button' : 'Choose a button'} onPress={choosing ? stopChoosing : choose} />
      {button && !choosing && (
        <Button
          kind="outline"
          label="Don’t use a button"
          onPress={() => {
            noButton();
            setMessage(null);
          }}
        />
      )}
      {message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
      <Text style={styles.body}>
        It works during a run and on this page. All other buttons control the music as usual.
        {button === 'playPause' ? ' To pause the music, say “pause music”.' : ''}
      </Text>
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft },
  message: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.ink },
  name: { fontFamily: fonts.textBold, fontSize: 24, lineHeight: 32, color: colors.ink },
}));
