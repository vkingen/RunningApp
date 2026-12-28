import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Button, Page, Title } from '../components/ui';
import { listRuns } from '../db';
import { averageSpeed, defaultName, formatDate, formatDistance, formatDuration, formatPace, formatSpeed } from '../lib/format';
import { themed } from '../theme';

export function RunsScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (runId: number) => void }) {
  const styles = useStyles();
  const [runs] = useState(listRuns);
  return (
    <Page>
      <FlatList
        data={runs}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ paddingHorizontal: 20, flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Title>Your runs</Title>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No runs yet. Your first one shows up here when you finish it.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpen(item.id)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
          >
            <View>
              <Text style={styles.distance}>{formatDistance(item.distanceM)} km</Text>
              <Text style={styles.date}>{formatDuration(item.movingMs)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2, flexShrink: 1 }}>
              <Text numberOfLines={1} style={styles.detail}>
                {item.name ?? defaultName(item.startedAt)}
              </Text>
              <Text style={styles.date}>
                {formatPace(averageSpeed(item.distanceM, item.movingMs))} /km, {formatSpeed(averageSpeed(item.distanceM, item.movingMs))} km/h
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

const useStyles = themed(({ colors, fonts, radius }) => ({
  empty: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.soft },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1.5,
    borderColor: colors.line,
    paddingVertical: 16,
  },
  distance: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 36 * fonts.scale, color: colors.ink },
  detail: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink },
  date: { fontFamily: fonts.text, fontSize: 14, color: colors.soft },
}));
