import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Theme } from '../theme';
import { FONT } from '../typography';

/**
 * Top-right card: gear in brackets, shift arrow, ECO/PERF pills and the
 * throttle bar — the layout from the mock.
 */
export function GearCard({
  gear,
  shift,
  eco,
  perf,
  throttle,
  theme,
  height,
}: {
  gear: number | null;
  shift: 'up' | 'down' | null;
  eco: number | null;
  perf: number | null;
  throttle: number | null;
  theme: Theme;
  height: number;
}) {
  const gearText = gear == null ? '–' : String(gear);
  const gearSize = height * 0.42;
  const bracketWidth = gearSize * 0.72;
  const bracketEdge = Math.max(2, height * 0.022);
  const pillText = Math.max(12, height * 0.105);
  const labelText = Math.max(11, height * 0.09);
  const pct = throttle == null ? 0 : Math.max(0, Math.min(100, Math.round(throttle)));

  return (
    <View
      style={[
        styles.card,
        { borderColor: theme.border, height, paddingVertical: height * 0.09, paddingHorizontal: 16 },
      ]}>
      <View style={styles.row}>
        {/* [ 4 ] */}
        <View style={[styles.bracket, { width: bracketWidth }]}>
          <View
            style={[
              styles.bracketSide,
              {
                left: 0,
                borderColor: theme.tint,
                borderLeftWidth: bracketEdge,
                borderTopWidth: bracketEdge,
                borderBottomWidth: bracketEdge,
                borderTopLeftRadius: 2,
                borderBottomLeftRadius: 2,
              },
            ]}
          />
          <Text
            allowFontScaling={false}
            style={[styles.gear, { color: theme.tint, fontSize: gearSize }]}>
            {gearText}
          </Text>
          <View
            style={[
              styles.bracketSide,
              {
                right: 0,
                borderColor: theme.tint,
                borderRightWidth: bracketEdge,
                borderTopWidth: bracketEdge,
                borderBottomWidth: bracketEdge,
                borderTopRightRadius: 2,
                borderBottomRightRadius: 2,
              },
            ]}
          />
        </View>

        <View style={styles.right}>
          <View style={styles.pillRow}>
            <View style={styles.shift}>
              {shift ? (
                <Text
                  allowFontScaling={false}
                  style={[styles.shiftArrow, { color: theme.tint, fontSize: labelText * 0.9 }]}>
                  {shift === 'up' ? '▲' : '▼'}
                </Text>
              ) : null}
              <Text
                allowFontScaling={false}
                style={[styles.shiftText, { color: theme.dim, fontSize: labelText }]}>
                SHIFT
              </Text>
            </View>

            <View style={styles.pills}>
              {eco != null ? (
                <View
                  style={[
                    styles.pill,
                    { borderColor: theme.tint, backgroundColor: 'transparent' },
                  ]}>
                  <Text
                    allowFontScaling={false}
                    style={[styles.pillText, { color: theme.tint, fontSize: pillText }]}>
                    ECO {eco}
                  </Text>
                </View>
              ) : null}
              {perf != null ? (
                <View
                  style={[
                    styles.pill,
                    { borderColor: theme.tint, backgroundColor: theme.tint },
                  ]}>
                  <Text
                    allowFontScaling={false}
                    style={[styles.pillText, { color: theme.bg, fontSize: pillText }]}>
                    PERF {perf}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.throttle}>
            <View style={styles.throttleLabels}>
              <Text
                allowFontScaling={false}
                style={[styles.caption, { color: theme.dim, fontSize: labelText }]}>
                THROTTLE
              </Text>
              <Text
                allowFontScaling={false}
                style={[styles.caption, { color: theme.tint, fontSize: labelText }]}>
                {pct}%
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: theme.border }]}>
              <View
                style={[
                  styles.barFill,
                  { backgroundColor: theme.tint, width: `${pct}%` },
                ]}
              />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  bracket: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  bracketSide: { position: 'absolute', top: 0, bottom: 0 },
  gear: { fontFamily: FONT.numeric, fontVariant: ['tabular-nums'] },
  right: { flex: 1, gap: 12, marginLeft: 18 },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 6,
  },
  shift: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  shiftArrow: { fontFamily: FONT.label },
  shiftText: { fontFamily: FONT.label, letterSpacing: 1.4 },
  pills: { flexDirection: 'row', gap: 8 },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pillText: { fontFamily: FONT.label, letterSpacing: 0.6 },
  throttle: { gap: 6 },
  throttleLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingRight: 6 },
  caption: { fontFamily: FONT.label, letterSpacing: 1.4 },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden', marginRight: 6 },
  barFill: { height: 8, borderRadius: 4 },
});
