import { Location, LocationAccuracy } from 'expo-location/next';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Page } from '../components/ui';
import { getSetting, setSetting } from '../db';
import { colors, fonts } from '../theme';

export function SetupScreen({ onDone }: { onDone: () => void }) {
  const [location, setLocation] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [battery, setBattery] = useState(() => getSetting('batteryDone') === '1');

  const refresh = useCallback(async () => {
    const l = await Location.getForegroundPermissions();
    setLocation(l.granted && l.accuracy === LocationAccuracy.FULL);
    setNotifications((await Location.getNotificationPermissions()).granted);
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const allowLocation = async () => {
    const p = await Location.requestForegroundPermissions();
    if (!(p.granted && p.accuracy === LocationAccuracy.FULL) && !p.canAskAgain) Linking.openSettings();
    refresh();
  };
  const allowNotifications = async () => {
    const p = await Location.requestNotificationPermissions();
    if (!p.granted && !p.canAskAgain) Linking.openSettings();
    refresh();
  };

  return (
    <Page>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Phone setup
        </Text>
        <Text style={styles.intro}>
          Three settings let the app follow your whole run, also with the screen locked.
        </Text>

        <Step done={location} title="Allow precise location">
          <Text style={styles.body}>Choose “Precise” and “While using the app”.</Text>
          {!location && <Button label="Allow location" onPress={allowLocation} />}
        </Step>

        <Step done={notifications} title="Allow notifications">
          <Text style={styles.body}>Shows that a run is being recorded. Tap it to get back to the app.</Text>
          {!notifications && <Button label="Allow notifications" onPress={allowNotifications} />}
        </Step>

        <Step done={battery} title="Stop Xiaomi from closing the app">
          <Text style={styles.body}>
            Open the app’s settings. Turn on Background autostart, then set Battery saver to No restrictions. The
            wording can differ a little between phone versions. On other phones, turn off battery limits for this app.
          </Text>
          <Button kind={battery ? 'text' : 'solid'} label="Open app settings" onPress={() => Linking.openSettings()} />
          {!battery && (
            <Button
              kind="outline"
              label="I’ve changed both"
              onPress={() => {
                setSetting('batteryDone', '1');
                setBattery(true);
              }}
            />
          )}
        </Step>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button
          big={location && notifications && battery}
          kind={location && notifications && battery ? 'solid' : 'text'}
          label={location && notifications && battery ? 'Done' : 'Finish this later'}
          onPress={() => {
            setSetting('setupDone', '1');
            onDone();
          }}
        />
      </View>
    </Page>
  );
}

function Step({ done, title, children }: { done: boolean; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <Text style={styles.stepTitle}>{title}</Text>
        {done && <Text style={styles.done}>Done</Text>}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: fonts.number, fontSize: 48, color: colors.track },
  intro: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink, marginBottom: 12 },
  step: { borderTopWidth: 1.5, borderColor: colors.line, paddingVertical: 20, gap: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  stepTitle: { fontFamily: fonts.textBold, fontSize: 20, color: colors.ink, flexShrink: 1 },
  done: { fontFamily: fonts.textBold, fontSize: 16, color: colors.track },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.inkSoft },
});
