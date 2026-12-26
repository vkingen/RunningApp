import { useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { screenToPlace, type Bounds, type Place } from '../lib/geo';

/** A clear sheet over the map that turns a finger's movement into a line on the map. */
export function DrawLayer({ bounds, onDraw }: { bounds: () => Bounds | null; onDraw: (line: Place[], done: boolean) => void }) {
  const size = useRef({ width: 1, height: 1 });
  const corner = useRef({ x: 0, y: 0 });
  const line = useRef<Place[]>([]);
  const sheet = useRef<any>(null);
  const add = (e: GestureResponderEvent) => {
    const area = bounds();
    if (!area) return;
    const { pageX, pageY } = e.nativeEvent;
    line.current = [
      ...line.current,
      screenToPlace(area, (pageX - corner.current.x) / size.current.width, (pageY - corner.current.y) / size.current.height),
    ];
  };
  return (
    <View
      ref={sheet}
      style={StyleSheet.absoluteFill}
      collapsable={false}
      onLayout={(e) => {
        size.current = e.nativeEvent.layout;
        sheet.current?.measureInWindow((x: number, y: number) => (corner.current = { x, y }));
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        line.current = [];
        add(e);
      }}
      onResponderMove={(e) => {
        add(e);
        onDraw(line.current, false);
      }}
      onResponderRelease={() => onDraw(line.current, true)}
      onResponderTerminate={() => onDraw(line.current, true)}
    />
  );
}
