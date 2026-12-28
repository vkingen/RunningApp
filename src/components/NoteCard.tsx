import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import type { Note } from '../db';
import type { Place } from '../lib/geo';
import { formatDate, formatDistance } from '../lib/format';
import { removeNote, rewriteNote } from '../notes';
import { confirmDelete } from '../platform/files';
import { playRecordings, stopRecordings } from '../platform/recordings';
import { themed, useLook } from '../theme';
import { Button } from './ui';

/** One note. Tap the words to change them. */
export function NoteCard({ note, focus = false, onSpot }: { note: Note; focus?: boolean; onSpot: (place: Place, name: string) => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const [text, setText] = useState(note.text);
  const [playing, setPlaying] = useState(false);
  const { lat, lon } = note;
  const mark = note.kind === 'mark';
  return (
    <View style={styles.card}>
      <TextInput
        accessibilityLabel={mark ? 'Name of the marked spot' : 'Note'}
        value={text}
        onChangeText={(t) => {
          setText(t);
          rewriteNote(note.id, t);
        }}
        autoFocus={focus}
        multiline
        maxLength={4000}
        placeholder={mark ? 'Marked spot' : note.audio.length ? 'Only a recording' : 'Write it here'}
        placeholderTextColor={colors.soft}
        style={styles.text}
      />
      <Text style={styles.soft}>
        {formatDate(note.t)}
        {note.distanceM !== null ? `, ${formatDistance(note.distanceM)} km into your run` : ''}
      </Text>
      <View style={styles.buttons}>
        {note.audio.length > 0 && (
          <Button
            kind="text"
            label={playing ? 'Stop' : 'Listen'}
            onPress={() => {
              if (playing) return stopRecordings();
              setPlaying(true);
              playRecordings(note.audio, () => setPlaying(false));
            }}
          />
        )}
        {lat !== null && lon !== null && <Button kind="text" label="On the map" onPress={() => onSpot({ lat, lon }, text || (mark ? 'Marked spot' : 'Note'))} />}
        <Button
          kind="text"
          label="Delete"
          color={colors.danger}
          onPress={() => (text || note.audio.length || mark ? confirmDelete('Delete this note?', 'This can’t be undone.', 'Delete', () => removeNote(note)) : removeNote(note))}
        />
      </View>
    </View>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  card: { backgroundColor: colors.field, borderRadius: Math.min(radius, 20), padding: 14, paddingBottom: 2, gap: 4 },
  text: { fontFamily: fonts.textBold, fontSize: 18, lineHeight: 25, color: colors.ink, padding: 0 },
  soft: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: colors.soft },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12 },
}));
