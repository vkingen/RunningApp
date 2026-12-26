import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { chooseHeadset, useHandsFree } from '../handsFree';
import { actions, buttons, gestures, isNormal, normal, type HeadsetButton, type Slot } from '../lib/gestures';
import { themed } from '../theme';
import { Button, Choices } from './ui';

const nameOf = (slot: Slot) => {
  const [button, gesture] = slot.split('.');
  return `${buttons.find((b) => b.id === button)!.name}, ${gestures.find((g) => g.id === gesture)!.name.toLowerCase()}`;
};

/** What every press on the headphones does: for each button, one action per kind of press. */
export function HeadsetControls() {
  const styles = useStyles();
  const { headset, pressed } = useHandsFree();
  const [button, setButton] = useState<HeadsetButton>('playPause');
  const [open, setOpen] = useState<Slot | null>(null);
  const [allowed, setAllowed] = useState(true);
  const doing = (slot: Slot) => actions.find((a) => a.id === headset[slot])!.name;
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.body}>
        Choose what each press does. A press has one job, so voice commands and music can’t get in each other’s way.
      </Text>
      <View accessibilityLiveRegion="polite" style={styles.result}>
        <Text style={styles.name}>{pressed ? nameOf(pressed) : 'Press a button on your headphones'}</Text>
        <Text style={styles.body}>{pressed ? doing(pressed) : 'What arrives at the app shows up here.'}</Text>
      </View>
      <Choices value={button} options={buttons.map((b) => ({ id: b.id, name: b.name.replace(' button', '') }))} onChoose={(id) => (setButton(id), setOpen(null))} />
      <View>
        {gestures.map((g) => {
          const slot: Slot = `${button}.${g.id}`;
          return (
            <View key={slot} style={styles.row}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === slot }} onPress={() => setOpen(open === slot ? null : slot)} style={styles.line}>
                <Text style={[styles.body, { flex: 1 }]}>{g.name}</Text>
                <Text style={styles.name}>{doing(slot)}</Text>
              </Pressable>
              {open === slot && (
                <View style={{ paddingBottom: 14 }}>
                  <Choices
                    value={headset[slot]}
                    options={actions}
                    onChoose={(id) => {
                      chooseHeadset({ [slot]: id }).then(setAllowed);
                      setOpen(null);
                    }}
                  />
                </View>
              )}
            </View>
          );
        })}
      </View>
      {!allowed && <Text style={styles.name}>The app isn’t allowed to use the microphone. Turn it on in the app’s settings.</Text>}
      <Text style={styles.body}>
        Many wireless earbuds turn a double or triple tap into Next or Previous themselves, and keep holding for their own use.
        Try yours above and set the press that shows up. If a button has a job for pressing twice or holding, one press waits up
        to a second to see if more follows.
      </Text>
      {!isNormal(headset) && <Button kind="outline" label="Back to normal" onPress={() => chooseHeadset(normal)} />}
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft },
  name: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.ink },
  result: { borderLeftWidth: 4, borderColor: colors.accent, paddingLeft: 14, gap: 2 },
  row: { borderBottomWidth: 1, borderColor: colors.line },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 12 },
}));
