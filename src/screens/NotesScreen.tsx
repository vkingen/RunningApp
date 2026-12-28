import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { NoteCard } from '../components/NoteCard';
import { PlanMap } from '../components/PlanMap';
import { Button, Choices, Page, Title } from '../components/ui';
import { getSetting, setSetting } from '../db';
import type { Place } from '../lib/geo';
import { listenToNote, speechSupport, useListening } from '../listening';
import { keepNote, refreshNotes, useNotes } from '../notes';
import { stopRecordings } from '../platform/recordings';
import { themed } from '../theme';

type Props = { onBack: () => void; onSpot: (place: Place, name: string) => void };

/** Everything you wrote down or marked, newest first. */
export function NotesScreen({ onBack, onSpot }: Props) {
  const styles = useStyles();
  const notes = useNotes();
  const { status, heard, reply } = useListening();
  const [support] = useState(speechSupport);
  const [language, setLanguage] = useState(() => getSetting('noteLanguage') ?? 'en');
  const [writing, setWriting] = useState<number | null>(null);
  const busy = status !== 'idle';
  useEffect(() => {
    refreshNotes();
    return stopRecordings;
  }, []);
  return (
    <Page>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
          <Title>Notes</Title>
          <Text style={styles.body}>
            During a run, press your voice button and say “take a note”. Say “mark this” to save the spot you’re at.
          </Text>
          <View style={{ gap: 8 }}>
            <Text style={styles.body}>I speak my notes in</Text>
            <Choices
              value={language}
              options={[{ id: 'en', name: 'English' }, { id: 'da', name: 'Danish' }]}
              onChoose={(id) => {
                setSetting('noteLanguage', id);
                setLanguage(id);
              }}
            />
          </View>
          {(busy || reply) && (
            <Text accessibilityLiveRegion="polite" style={styles.heard}>{busy ? heard || 'Listening…' : reply}</Text>
          )}
          {notes.length === 0 && !busy && <Text style={styles.heard}>No notes yet.</Text>}
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} focus={n.id === writing} onSpot={onSpot} />
          ))}
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
          {support !== 'none' && <Button label={busy ? 'Save the note' : 'Speak a note'} onPress={listenToNote} />}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Write one" onPress={() => setWriting(keepNote('note', ''))} />
            </View>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Back" onPress={onBack} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

/** One marked spot on the map. */
export function SpotScreen({ place, name, onBack }: { place: Place; name: string; onBack: () => void }) {
  const styles = useStyles();
  const [fit] = useState([place]);
  return (
    <Page>
      <PlanMap centre={place} line={[]} arrows={false} outline={[]} pins={fit} here={null} fit={fit} drawing={false} onTap={() => {}} onMove={() => {}} onDraw={() => {}} />
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 12 }}>
        <Text numberOfLines={2} style={styles.heard}>{name}</Text>
        <Button kind="outline" label="Back" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.soft },
  heard: { fontFamily: fonts.textBold, fontSize: 19, lineHeight: 27, color: colors.ink },
}));
