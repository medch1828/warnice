import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import type { Status } from '../lib/api';
import { colors, statusStyle, type } from '../lib/theme';

export type Point = { value: number; status: Status };

const HEIGHT = 140;
const PAD = 8;

/** Line chart, oldest point first. Dot colour shows the spoilage status. */
export function TrendChart({ points, format, slots }: {
  points: Point[];
  format: (value: number) => string;
  /** Fixed number of x positions, so a running simulation grows left to right. */
  slots?: number;
}) {
  const [width, setWidth] = useState(0);
  if (!points.length) return <Text style={type.caption}>No data to plot yet.</Text>;

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const count = Math.max(slots ?? points.length, points.length);
  const x = (i: number) => (count === 1 ? width / 2 : PAD + (i * (width - PAD * 2)) / (count - 1));
  const y = (v: number) =>
    max === min ? HEIGHT / 2 : HEIGHT - PAD - ((v - min) / (max - min)) * (HEIGHT - PAD * 2);

  return (
    <View
      accessible
      accessibilityLabel={`Chart of ${points.length} readings from ${format(values[0])} to ${format(values[values.length - 1])}`}
    >
      <Text style={type.caption}>Max {format(max)}</Text>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {[PAD, HEIGHT / 2, HEIGHT - PAD].map((gridY) => (
              <Line key={gridY} x1={0} x2={width} y1={gridY} y2={gridY} stroke={colors.border} />
            ))}
            <Polyline
              points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2}
            />
            {points.map((p, i) => (
              <Circle key={i} cx={x(i)} cy={y(p.value)} r={3.5} fill={statusStyle[p.status].ink} />
            ))}
          </Svg>
        )}
      </View>
      <Text style={type.caption}>Min {format(min)}</Text>
      <View style={styles.legend}>
        {(['Safe', 'Warning', 'Danger'] as const).map((status) => (
          <View key={status} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: statusStyle[status].ink }]} />
            <Text style={type.caption}>{status}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 12, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
