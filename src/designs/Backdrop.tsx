import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useLook } from '../theme';

/** The soft glows behind Glass. */
export function Backdrop() {
  const { extra } = useLook();
  const glows = [
    { id: 'g1', color: extra.a, cx: 60, cy: 130, rx: 300, ry: 290 },
    { id: 'g2', color: extra.b, cx: 340, cy: 420, rx: 270, ry: 280 },
    { id: 'g3', color: extra.c, cx: 130, cy: 780, rx: 340, ry: 300 },
  ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 800" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {glows.map((g) => (
            <RadialGradient key={g.id} id={g.id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={g.color} stopOpacity={0.95} />
              <Stop offset="0.45" stopColor={g.color} stopOpacity={0.6} />
              <Stop offset="1" stopColor={g.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {glows.map((g) => (
          <Ellipse key={g.id} cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} fill={`url(#${g.id})`} />
        ))}
      </Svg>
    </View>
  );
}
