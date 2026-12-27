import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { chooseHeadset, pressGap, setPressGap, useHandsFree } from '../handsFree';
import { actions, isNormal, normal, slots, type HeadsetMap, type Slot } from '../lib/gestures';
import { themed } from '../theme';
import { Button, Choices, Stepper } from './ui';

/** What each signal from the headphones does. The one that just came in is lit, so you can see what yours send. */
export function HeadsetControls() {
  const styles = useStyles();
  const { headset, pressed, gap } = useHandsFree();
  const [wait, setWait] = useState(pressGap);
  const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  const several = headset['playPause.twice'] !== 'none' || headset['playPause.three'] !== 'none';
  const [open, setOpen] = useState<Slot | null>(null);
  const [allowed, setAllowed] = useState(true);
  const choose = (change: Partial<HeadsetMap>) => {
    chooseHeadset(change).then(setAllowed);
    setOpen(null);
  };
  const row = ({ id, name }: { id: Slot; name: string }) => {
    const lit = pressed?.slot === id;
    return (
      <View key={id} style={[styles.row, lit && styles.lit]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === id }} onPress={() => setOpen(open === id ? null : id)} style={styles.line}>
          <Text style={[lit ? styles.name : styles.body, { flex: 1 }]}>{name}</Text>
          <Text style={styles.name}>{actions.find((a) => a.id === headset[id])!.name}</Text>
        </Pressable>
        {open === id && (
          <View style={{ paddingBottom: 14 }}>
            <Choices value={headset[id]} options={actions} onChoose={(action) => choose({ [id]: action })} />
          </View>
        )}
      </View>
    );
  };
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.body}>Use your headphones now. The line that lights up is what the app received. Tap a line to change what it does.</Text>

      <Text style={styles.head}>Play/pause button</Text>
      <View>{slots.slice(0, 4).map(row)}</View>
      <Text style={styles.body}>
        Holding often opens the phone’s own assistant instead.
      </Text>
      {several && (
        <>
          <Text style={styles.name}>Wait for another press</Text>
          <Stepper
            name="waiting time"
            text={seconds(wait)}
            onChange={(by) => {
              const next = Math.min(1500, Math.max(300, wait + by * 100));
              setWait(next);
              setPressGap(next);
            }}
          />
          <Text style={styles.body}>
            {gap === null
              ? 'Press play/pause twice to measure how fast you are.'
              : `Your last two presses came ${seconds(gap)} apart. ${gap > wait ? 'That’s too slow for this setting, so make it longer.' : 'That fits.'}`}
            {' '}One press acts after this time, so shorter feels quicker.
          </Text>
        </>
      )}

      <Text style={styles.head}>Changing songs</Text>
      <View>{slots.slice(4, 6).map(row)}</View>
      <Text style={styles.body}>
        Do this the way your headphones do it: a button of its own, holding volume up or down, or tapping twice. The app only
        hears “next” or “previous”.
      </Text>

      <Text style={styles.head}>Other buttons</Text>
      <View>{slots.slice(6).map(row)}</View>
      <Text style={styles.body}>
        Try the power button too, with a short press. On many headphones it’s the same as play/pause, so that line lights up. If
        nothing lights up, the headphones keep that button to themselves, and no app can use it.
      </Text>

      {!allowed && <Text style={styles.name}>The app isn’t allowed to use the microphone. Turn it on in the app’s settings.</Text>}
      {!isNormal(headset) && <Button kind="outline" label="Back to normal" onPress={() => choose(normal)} />}
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft },
  name: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.ink },
  head: { fontFamily: fonts.textBold, fontSize: 18, lineHeight: 25, color: colors.ink, marginTop: 8 },
  row: { borderBottomWidth: 1, borderColor: colors.line },
  lit: { borderLeftWidth: 4, borderLeftColor: colors.accent, paddingLeft: 12 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 12 },
}));
