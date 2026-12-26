import { Pressable, Text, View } from 'react-native';
import { buttonLook } from '../designs/surfaces';
import { looks, themed, useChooseLook, useLook, type Look } from '../theme';

/** A small sample of every look, drawn in its own colours and numbers. */
export function LookPicker() {
  const styles = useStyles();
  return (
    <View style={{ gap: 14 }}>
      <Text style={styles.name}>Designs</Text>
      <Group list={looks.filter((l) => l.design !== 'classic')} />
      <Text style={styles.name}>Simple looks</Text>
      <Group list={looks.filter((l) => l.design === 'classic')} />
    </View>
  );
}

function Group({ list }: { list: Look[] }) {
  const styles = useStyles();
  const { colors, id: chosen } = useLook();
  const choose = useChooseLook();
  return (
    <View style={styles.grid}>
      {list.map((l) => (
        <Pressable
          key={l.id}
          accessibilityRole="radio"
          accessibilityState={{ checked: l.id === chosen }}
          accessibilityLabel={`${l.name}. ${l.about}`}
          onPress={() => choose(l.id)}
          style={styles.item}
        >
          <View style={[styles.frame, { borderColor: l.id === chosen ? colors.accent : 'transparent' }]}>
            <View style={[styles.sample, { backgroundColor: l.colors.bg, borderColor: l.colors.line }]}>
              <Text style={{ fontFamily: l.fonts.number, fontSize: 46 * l.fonts.scale, lineHeight: 50, color: l.colors.ink }}>
                5.24
              </Text>
              <View style={[styles.stripe, { borderRadius: l.radius }, buttonLook(l, 'solid', l.design !== 'classic', l.colors.accent, l.colors.onAccent).box, l.design === 'words' && { height: 0 }]} />
            </View>
          </View>
          <Text style={styles.name}>{l.name}</Text>
          <Text style={styles.about}>{l.about}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 },
  item: { width: '48%' },
  frame: { borderWidth: 2.5, borderRadius: 16, padding: 3 },
  sample: { height: 104, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  stripe: { width: 84, height: 20 },
  name: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, marginTop: 6 },
  about: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: colors.soft },
}));
