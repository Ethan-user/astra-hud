import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Theme } from '../theme';
import { FONT } from '../typography';
import { ArcGauge } from './ArcGauge';

/**
 * Bottom-right card: four arc gauges (coolant, boost, rpm, fuel) with the
 * voltage / DTC footer line.
 */
export function GaugesCard({
  coolant,
  coolantUnit,
  boost,
  rpm,
  fuel,
  voltage,
  dtc,
  theme,
  gaugeSize,
  footerSize,
}: {
  coolant: number | null;
  coolantUnit: string;
  boost: number | null;
  rpm: number | null;
  fuel: number | null;
  voltage: number | null;
  dtc: number | null;
  theme: Theme;
  gaugeSize: number;
  footerSize: number;
}) {
  const coolantHot = coolant != null && coolant > 105;
  const coolantShown =
    coolant == null
      ? null
      : coolantUnit === '°F'
        ? Math.round(coolant * 1.8 + 32)
        : Math.round(coolant);
  const fuelLow = fuel != null && fuel < 12;

  const coolantProgress =
    coolant == null ? 0 : Math.min(1, Math.max(0, (coolant - 40) / 90));
  const boostProgress =
    boost == null ? 0 : Math.min(1, Math.max(0, (boost + 1) / 3));
  const rpmProgress = rpm == null ? 0 : Math.min(1, Math.max(0, rpm / 8000));
  const fuelProgress = fuel == null ? 0 : Math.min(1, Math.max(0, fuel / 100));

  const boostText =
    boost == null ? '–' : `${boost >= 0 ? '+' : ''}${boost.toFixed(1)}`;
  const dtcText = dtc == null ? 'DTC –' : dtc === 0 ? 'DTC NONE' : `DTC ${dtc}`;

  return (
    <View style={[styles.card, { borderColor: theme.border }]}>
      <View style={styles.grid}>
        <View style={styles.row}>
          <ArcGauge
            value={coolantShown == null ? '–' : coolantShown}
            unit={coolantUnit}
            progress={coolantProgress}
            color={coolantHot ? theme.alert : theme.tint}
            theme={theme}
            size={gaugeSize}
          />
          <ArcGauge
            value={boostText}
            unit="BAR"
            progress={boostProgress}
            color={theme.tint}
            theme={theme}
            size={gaugeSize}
          />
        </View>
        <View style={styles.row}>
          <ArcGauge
            label="RPM"
            value={rpm == null ? '–' : Math.round(rpm).toLocaleString('en-GB')}
            subUnit="x1000 r/min"
            progress={rpmProgress}
            color={theme.tint}
            theme={theme}
            size={gaugeSize}
          />
          <ArcGauge
            label="FUEL"
            value={fuel == null ? '–' : `${Math.round(fuel)}%`}
            progress={fuelProgress}
            color={fuelLow ? theme.alert : theme.tint}
            theme={theme}
            size={gaugeSize}
          />
        </View>
      </View>

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Text
          allowFontScaling={false}
          style={[styles.footerText, { color: theme.dim, fontSize: footerSize }]}>
          {voltage == null ? '–' : `${voltage.toFixed(1)}V`}
          {'  •  '}
          {dtcText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    justifyContent: 'space-between',
  },
  grid: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 6,
    marginTop: 4,
    alignItems: 'center',
  },
  footerText: { fontFamily: FONT.label, letterSpacing: 1.4 },
});
