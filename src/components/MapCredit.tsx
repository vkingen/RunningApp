import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { themed } from '../theme';

/**
 * Says where the map comes from. The licences of OpenStreetMap and OpenMapTiles ask for this. It may go away
 * after five seconds, as long as it can still be found somewhere: that is under The map in Settings.
 */
export function MapCredit() {
  const styles = useStyles();
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 6000);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <View pointerEvents="none" style={styles.box}>
      <Text style={styles.text}>© OpenMapTiles © OpenStreetMap</Text>
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  box: { position: 'absolute', right: 6, bottom: 6, backgroundColor: colors.bg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, opacity: 0.85 },
  text: { fontFamily: fonts.text, fontSize: 11, color: colors.ink },
}));
