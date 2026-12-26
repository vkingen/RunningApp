import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Page } from '../components/ui';
import { listRuns, type SavedRun } from '../db';
import { averageSpeed, formatDate, formatDistance, formatDuration, formatPace } from '../lib/format';
import { colors, fonts } from '../theme';

export function RunsScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (run: SavedRun) => void }) {
  const [runs] = useState(listRuns);
  return (
    <Page>
      <FlatList
        data={runs}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ paddingHorizontal: 20, flexGrow: 1 }}
        ListHeaderComponent={
          <Text accessibilityRole="header" style={styles.title}>
            Your runs
          </Text>
        }
        ListEmptyComponent={<Text style={styles.empty}>No runs yet. Your first one shows up here when you finish it.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpen(item)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.distance}>{formatDistance(item.distanceM)} km</Text>
            <View style={{ alignItems: 'flex-end', gap: 2, flexShrink: 1 }}>
              <Text style={styles.detail}>
                {formatDuration(item.movingMs)}, {formatPace(averageSpeed(item.distanceM, item.movingMs))} /km
              </Text>
              <Text style={styles.date}>{formatDate(item.startedAt)}</Text>
            </View>
          </Pressable>
        )}
      />
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.number, fontSize: 48, color: colors.track, marginBottom: 8 },
  empty: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.inkSoft },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1.5,
    borderColor: colors.line,
    paddingVertical: 16,
  },
  distance: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 36, color: colors.ink },
  detail: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink },
  date: { fontFamily: fonts.text, fontSize: 14, color: colors.inkSoft },
});
