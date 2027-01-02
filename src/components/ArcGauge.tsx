import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import type { Theme } from '../theme';
import { FONT } from '../typography';

/** 0° is 12 o'clock; the arc runs clockwise from -130° to +130° (260° sweep). */
const START_ANGLE = -130;
const SWEEP = 260;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  const large = to - from <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`;
}

export function ArcGauge({
  label,
  value,
  unit,
  subUnit,
  progress,
  color,
  theme,
  size,
  segments = 14,
}: {
  label?: string;
  value: string | number;
  unit?: string;
  subUnit?: string;
  progress: number;
  color: string;
  theme: Theme;
  size: number;
  segments?: number;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const cx = size / 2;
  const cy = size / 2;
  const trackRadius = size * 0.4;
  const strokeWidth = Math.max(6, size * 0.075);
  const tickInner = size * 0.325;
  const tickOuter = size * 0.385;
  const activeEnd = START_ANGLE + SWEEP * clamped;

  const ticks = Array.from({ length: segments + 1 }, (_, index) => {
    const angle = START_ANGLE + (SWEEP * index) / segments;
    return {
      angle,
      active: angle <= activeEnd,
      from: polar(cx, cy, tickInner, angle),
      to: polar(cx, cy, tickOuter, angle),
    };
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Path
          d={arcPath(cx, cy, trackRadius, START_ANGLE, START_ANGLE + SWEEP)}
          fill="none"
          stroke={theme.border}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {clamped > 0.01 && (
          <Path
            d={arcPath(cx, cy, trackRadius, START_ANGLE, activeEnd)}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        )}
        {ticks.map((tick, index) => (
          <Line
            key={index}
            x1={tick.from.x}
            y1={tick.from.y}
            x2={tick.to.x}
            y2={tick.to.y}
            stroke={tick.active ? color : theme.border}
            strokeWidth={index % 2 === 0 ? Math.max(2, size * 0.012) : Math.max(1, size * 0.007)}
            strokeLinecap="round"
          />
        ))}
      </Svg>

      <View style={styles.centre} pointerEvents="none">
        {label ? (
          <Text
            allowFontScaling={false}
            style={[styles.label, { color: theme.dim, fontSize: size * 0.075 }]}>
            {label}
          </Text>
        ) : null}
        <Text
          allowFontScaling={false}
          style={[styles.value, { color, fontSize: size * 0.26 }]}>
          {value}
        </Text>
        {unit ? (
          <Text
            allowFontScaling={false}
            style={[styles.unit, { color: theme.dim, fontSize: size * 0.085 }]}>
            {unit}
          </Text>
        ) : null}
        {subUnit ? (
          <Text
            allowFontScaling={false}
            style={[styles.subUnit, { color: theme.dim, fontSize: size * 0.06 }]}>
            {subUnit}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  centre: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: FONT.label, letterSpacing: 1.2 },
  value: { fontFamily: FONT.numeric, fontVariant: ['tabular-nums'], lineHeight: undefined },
  unit: { fontFamily: FONT.label, letterSpacing: 1.2 },
  subUnit: { fontFamily: FONT.label, letterSpacing: 0.8 },
});
