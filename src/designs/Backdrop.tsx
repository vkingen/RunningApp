import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useLook } from '../theme';

const STARS = [[42, 90, 1.4], [118, 52, 1], [201, 118, 1.6], [306, 74, 1.1], [330, 190, 1.5], [70, 214, 1.1], [158, 262, 1], [262, 236, 1.2], [26, 330, 1.3], [226, 338, 1], [338, 322, 1.1], [108, 384, 1]];

/** Night at the top, warm sand at the bottom. `calm` keeps it dark, for pages with a lot to read. */
export function Backdrop({ calm = false }: { calm?: boolean }) {
  const { extra } = useLook();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 800" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={extra.b} />
            <Stop offset={calm ? '0.8' : '0.5'} stopColor={calm ? extra.b : '#3A3A48'} />
            <Stop offset={calm ? '0.95' : '0.76'} stopColor={calm ? '#33353F' : '#8A7067'} />
            <Stop offset="1" stopColor={calm ? '#3A3A48' : extra.d} />
          </LinearGradient>
        </Defs>
        <Rect width={360} height={800} fill="url(#sky)" />
        {!calm && STARS.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={extra.d} />)}
      </Svg>
    </View>
  );
}
