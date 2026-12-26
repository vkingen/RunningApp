import { useEffect, useState } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { Button, Page, Stat } from '../components/ui';
import { pressedIn, raised } from '../designs/surfaces';
import { openApp, press } from '../handsFree';
import { averageSpeed, formatDistance, formatDuration, formatPace } from '../lib/format';
import { metres } from '../lib/navigator';
import { useListening } from '../listening';
import { useNavigation } from '../navigation';
import { useRecorder } from '../recorder';
import { themed, useLook } from '../theme';

/** What you see when you wake the locked phone during a run: one button you can hit without looking. */
export function ArmScreen() {
  const styles = useStyles();
  const look = useLook();
  const { colors, design, extra } = look;
  const { tracker, status } = useRecorder();
  const { guidance } = useNavigation();
  const { status: ears, heard, reply, repliedAt } = useListening();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const listening = ears !== 'idle';
  const time = tracker?.movingMs(now) ?? 0;
  const distance = tracker?.distanceM ?? 0;
  const turn = guidance?.state === 'on' && guidance.next ? `In ${metres(guidance.next.inM)}: ${guidance.next.text}` : null;
  const below = listening
    ? heard || 'Say “next song” or “how far”'
    : reply && now - repliedAt < 8000
      ? reply
      : (turn ?? (status === 'paused' ? 'The run is paused' : 'Press, wait for the tone, then speak'));

  // The button in the style of the design you chose
  const [face, ink]: [ViewStyle, string] =
    design === 'soft'
      ? [listening ? pressedIn(look) : raised(look), colors.accent]
      : design === 'outline'
        ? [{ borderWidth: listening ? 6 : 2.5, borderColor: colors.accent }, colors.accent]
        : design === 'tiles' || design === 'bands'
          ? [{ backgroundColor: listening ? colors.accent : extra.a, borderRadius: design === 'tiles' ? 40 : 0 }, listening ? colors.onAccent : colors.ink]
          : [{ backgroundColor: listening ? colors.ink : colors.accent }, listening ? colors.bg : colors.onAccent];

  return (
    <Page>
      {tracker ? (
        <View style={styles.row}>
          <Stat value={formatDistance(distance)} label="km" color={colors.ink} size={44} />
          <Stat value={formatDuration(time)} label="Time" color={colors.ink} size={44} />
          <Stat value={formatPace(averageSpeed(distance, time))} label="Average /km" color={colors.ink} size={44} />
        </View>
      ) : (
        <Text style={styles.below}>This is a test. No run is being recorded.</Text>
      )}
      <View style={styles.middle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Cancel listening' : 'Give a voice command'}
          onPress={press}
          hitSlop={40}
          style={({ pressed }) => [
            styles.button,
            face,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={[styles.label, { color: ink }]}>
            {ears === 'listening' ? 'Listening' : ears === 'thinking' ? 'One moment' : 'Speak'}
          </Text>
        </Pressable>
      </View>
      <Text accessibilityLiveRegion="polite" numberOfLines={3} style={styles.below}>
        {below}
      </Text>
      <Button kind="text" label="Open the app" color={colors.ink} onPress={openApp} />
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  row: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 12 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: { width: 300, height: 300, borderRadius: 150, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.textBold, fontSize: 40 },
  below: {
    fontFamily: fonts.textBold, fontSize: 22, lineHeight: 30, minHeight: 90, color: colors.ink,
    textAlign: 'center', paddingHorizontal: 24,
  },
}));
