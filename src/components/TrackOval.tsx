import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const W = 360;
const H = 216;
const LANES = 4;
const GAP = 9;

/** One lap, starting at the finish line and running anticlockwise like on a real track. */
function lane(inset: number) {
  const r = H / 2 - inset;
  const left = H / 2;
  const right = W - H / 2;
  const top = inset;
  const bottom = H - inset;
  return {
    d: `M ${right} ${bottom} A ${r} ${r} 0 0 0 ${right} ${top} L ${left} ${top} A ${r} ${r} 0 0 0 ${left} ${bottom} Z`,
    length: 2 * (right - left) + 2 * Math.PI * r,
  };
}

type Props = {
  /** How far into the current kilometre, 0 to 1. */
  progress: number;
  line: string;
  highlight: string;
  children: ReactNode;
};

/** The track around the distance. One full lap of the inside lane is one kilometre. */
export function TrackOval({ progress, line, highlight, children }: Props) {
  const inside = lane(6 + GAP * (LANES - 1));
  return (
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {Array.from({ length: LANES }, (_, i) => (
          <Path key={i} d={lane(6 + GAP * i).d} stroke={line} strokeWidth={1.5} strokeOpacity={0.45} fill="none" />
        ))}
        {progress > 0 && (
          <Path
            d={inside.d}
            stroke={highlight}
            strokeWidth={7}
            strokeDasharray={[inside.length * progress, inside.length]}
            fill="none"
          />
        )}
        <Path
          d={`M ${W - H / 2} ${H - 6 - GAP * (LANES - 1) - 4} V ${H - 5}`}
          stroke={line}
          strokeWidth={3}
        />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}
