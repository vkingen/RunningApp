import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLook } from '../theme';

const W = 360;
const H = 216;

/** One lap, starting at the finish line and running anticlockwise like on a real track. */
function lane(inset: number) {
  const r = H / 2 - inset;
  const left = H / 2;
  const right = W - H / 2;
  const top = inset;
  const bottom = H - inset;
  const straight = right - left;
  const curve = Math.PI * r;
  const length = 2 * (straight + curve);
  return {
    d: `M ${right} ${bottom} A ${r} ${r} 0 0 0 ${right} ${top} L ${left} ${top} A ${r} ${r} 0 0 0 ${left} ${bottom} Z`,
    length,
    /** Where you are after part of a lap, 0 to 1 */
    at(progress: number) {
      const s = progress * length;
      if (s < curve) return { x: right + r * Math.sin(s / r), y: H / 2 + r * Math.cos(s / r) };
      if (s < curve + straight) return { x: right - (s - curve), y: top };
      if (s < 2 * curve + straight) {
        const a = (s - curve - straight) / r;
        return { x: left - r * Math.sin(a), y: H / 2 - r * Math.cos(a) };
      }
      return { x: left + (s - 2 * curve - straight), y: bottom };
    },
  };
}

type Props = { /** 0 to 1 */ progress: number; line: string; highlight: string; children: ReactNode };

/** Draws progress around (or under) its content, in the way the chosen look prefers. */
export function Dial(props: Props) {
  const { dial } = useLook();
  if (dial === 'bar') return <Bar {...props} />;
  return <Oval {...props} lanes={dial === 'lanes' ? 4 : 1} />;
}

function Oval({ progress, line, highlight, children, lanes }: Props & { lanes: number }) {
  const gap = 9;
  const inset = (i: number) => 9 + gap * i;
  const inside = lane(inset(lanes - 1));
  const runner = inside.at(progress);
  return (
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {Array.from({ length: lanes }, (_, i) => (
          <Path key={i} d={lane(inset(i)).d} stroke={line} strokeWidth={1.5} strokeOpacity={0.35} fill="none" />
        ))}
        {progress > 0 && (
          <Path
            d={inside.d}
            stroke={highlight}
            strokeWidth={lanes > 1 ? 7 : 3}
            strokeDasharray={[inside.length * progress, inside.length]}
            fill="none"
          />
        )}
        {lanes > 1 ? (
          <Path d={`M ${W - H / 2} ${H - inset(lanes - 1) - 4} V ${H - 6}`} stroke={line} strokeWidth={3} />
        ) : (
          <Circle cx={runner.x} cy={runner.y} r={7} fill={highlight} />
        )}
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}

function Bar({ progress, line, highlight, children }: Props) {
  return (
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 24, gap: 24 }}>
      <View style={{ alignItems: 'center' }}>{children}</View>
      <View style={{ height: 4, justifyContent: 'center' }}>
        <View style={{ height: 1, backgroundColor: line, opacity: 0.35 }} />
        <View style={{ position: 'absolute', height: 4, width: `${Math.min(1, progress) * 100}%`, backgroundColor: highlight }} />
      </View>
    </View>
  );
}
