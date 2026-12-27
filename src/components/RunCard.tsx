import type { Ref } from 'react';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import type { Place } from '../lib/geo';
import { useLook } from '../theme';

export const CARD = { width: 360, height: 450 };
const ROUTE = { x: 34, y: 34, width: 292, height: 224 };

/** The bird from the logo, 1024 wide. */
const BIRD = [
  'M702 362 C700 300 656 262 604 262 C546 262 516 298 484 340 C446 388 372 408 306 456 C256 492 214 532 180 580 C232 572 282 582 326 606 C392 644 474 668 554 652 C652 632 724 562 728 476 C730 432 706 408 702 362 Z',
  'M704 356 L856 384M566 452 C520 536 418 566 306 540M586 646 L642 742 L716 850 L782 838M470 658 L452 762 L336 806 L306 756',
];

type Props = { ref?: Ref<Svg>; path: Place[]; name: string; date: string; km: string; time: string; pace: string };

/** The picture of a run that you share: the shape of the route, without a map or street names. */
export function RunCard({ ref, path, name, date, km, time, pace }: Props) {
  const { colors, fonts } = useLook();
  const cos = Math.cos(((path[0]?.lat ?? 0) * Math.PI) / 180);
  const xs = path.map((p) => p.lon * cos);
  const ys = path.map((p) => -p.lat);
  const [left, right] = range(xs);
  const [top, bottom] = range(ys);
  const scale = Math.min(ROUTE.width / Math.max(right - left, 1e-5), ROUTE.height / Math.max(bottom - top, 1e-5));
  const at = (i: number) => ({
    x: ROUTE.x + ROUTE.width / 2 + (xs[i] - (left + right) / 2) * scale,
    y: ROUTE.y + ROUTE.height / 2 + (ys[i] - (top + bottom) / 2) * scale,
  });
  const line = path.map((_, i) => `${i ? 'L' : 'M'}${at(i).x.toFixed(1)} ${at(i).y.toFixed(1)}`).join('');
  const facts = [{ label: 'km', value: km }, { label: 'Time', value: time }, { label: 'Average /km', value: pace }];
  const last = path.length - 1;
  return (
    <Svg ref={ref} viewBox={`0 0 ${CARD.width} ${CARD.height}`} width="100%" height="100%">
      <Rect width={CARD.width} height={CARD.height} fill={colors.bg} />
      {last > 0 && (
        <>
          <Path d={line} fill="none" stroke={colors.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={at(0).x} cy={at(0).y} r={6} fill={colors.bg} stroke={colors.accent} strokeWidth={3.5} />
          <Circle cx={at(last).x} cy={at(last).y} r={7.5} fill={colors.accent} />
        </>
      )}
      <Text x={28} y={304} fill={colors.ink} fontFamily={fonts.textBold} fontSize={Math.min(22, (22 * 27) / Math.max(1, name.length))}>{name}</Text>
      <Text x={28} y={325} fill={colors.soft} fontFamily={fonts.text} fontSize={14}>{date}</Text>
      {facts.map((f, i) => (
        <G key={f.label}>
          <Text x={28 + i * 108} y={374} fill={colors.ink} fontFamily={fonts.number} fontSize={Math.min(34, (34 * 5) / f.value.length)}>{f.value}</Text>
          <Text x={28 + i * 108} y={394} fill={colors.soft} fontFamily={fonts.text} fontSize={13}>{f.label}</Text>
        </G>
      ))}
      <G transform="translate(22 409) scale(0.03)">
        {BIRD.map((d) => (
          <Path key={d} d={d} fill="none" stroke={colors.accent} strokeWidth={56} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </G>
      <Text x={54} y={430} fill={colors.soft} fontFamily={fonts.textBold} fontSize={13}>Sanderling</Text>
    </Svg>
  );
}

/** Lowest and highest. A long run has too many points for Math.min(...list). */
const range = (list: number[]) => list.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity]);
