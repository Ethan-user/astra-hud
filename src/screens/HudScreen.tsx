import * as Brightness from 'expo-brightness';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { DistanceBar } from '../components/DistanceBar';
import { Figures } from '../components/Figures';
import { RoadView } from '../components/RoadView';
import { RpmBar } from '../components/RpmBar';
import { Tile } from '../components/Tile';
import { SpeedReadout } from '../components/SpeedReadout';
import { useSpeed } from '../location/useSpeed';
import { useNavInstruction } from '../nav/useNavInstruction';
import { useTurnDistance } from '../nav/useTurnDistance';
import { useObd } from '../obd/useObd';
import { useSettings, useTheme } from '../settings/SettingsContext';
import { useQuietMode } from '../settings/useQuietMode';
import { useSpeedLimit } from '../speed/useSpeedLimit';
import { FONT, WIDEST_CELL_EM } from '../typography';
import { compassPoint, distanceLabel, kmhTo, speedFromMs, speedLabel, tempLabel } from '../units';

const REDLINE_RPM = 7000;

const LANE_LABEL = { left: 'KEEP LEFT', center: 'MIDDLE LANE', right: 'KEEP RIGHT' } as const;

export function HudScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { settings } = useSettings();
  const { theme, tint } = useTheme();
  const { width, height } = useWindowDimensions();

  useKeepAwake();

  const gps = useSpeed(settings.demoMode);
  const obd = useObd({
    enabled: settings.obdEnabled,
    demoMode: settings.demoMode,
    deviceId: settings.obdDeviceId,
    deviceName: settings.obdDeviceName,
  });
  const navigation = useNavInstruction(settings.navEnabled);
  const nav = navigation.instruction;
  const approach = useTurnDistance(nav != null, nav?.distanceM ?? null, gps.speedMs);
  const posted = useSpeedLimit(settings.speedLimits, gps.latitude, gps.longitude);
  useQuietMode(settings.quietMode);

  useEffect(() => {
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
  }, []);

  useEffect(() => {
    if (settings.landscape) {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    } else {
      void ScreenOrientation.unlockAsync();
    }
  }, [settings.landscape]);

  useEffect(() => {
    Brightness.setBrightnessAsync(settings.brightness).catch(() => {});
  }, [settings.brightness]);

  const speed = gps.speedMs == null ? null : speedFromMs(gps.speedMs, settings.unit);
  const limit = posted.kmh == null ? null : Math.round(kmhTo(posted.kmh, settings.unit));
  const overPosted = limit != null && speed != null && speed > limit + 2;
  const overSet = settings.speedAlert > 0 && speed != null && speed > settings.speedAlert;

  // Always landscape split: turn instructions left, car data right.
  const turnWidth = width * 0.5;
  const carWidth = width * 0.5;
  const carHeight = height;

  const { readings } = obd;
  const showObd = settings.obdEnabled && obd.status === 'live';

  const tiles: { label: string; value: string; tone?: string }[] = [];
  if (showObd) {
    if (obd.gear != null) tiles.push({ label: 'GEAR', value: String(obd.gear), tone: tint });
    if (readings.coolant != null) {
      tiles.push({
        label: 'COOLANT',
        value: tempLabel(readings.coolant, settings.fahrenheit),
        tone: readings.coolant > 105 ? theme.alert : undefined,
      });
    }
    if (readings.throttle != null) {
      tiles.push({ label: 'THROTTLE', value: `${Math.round(readings.throttle)}%` });
    }
    if (readings.ambient != null) {
      tiles.push({ label: 'OUTSIDE', value: tempLabel(readings.ambient, settings.fahrenheit) });
    }
    if (readings.fuel != null) {
      tiles.push({
        label: 'FUEL',
        value: `${Math.round(readings.fuel)}%`,
        tone: readings.fuel < 12 ? theme.alert : undefined,
      });
    }
    if (readings.voltage != null) {
      tiles.push({
        label: 'BATTERY',
        value: `${readings.voltage.toFixed(1)}V`,
        tone: readings.voltage < 11.9 ? theme.alert : undefined,
      });
    }
  }

  const status: string[] = [];
  if (settings.demoMode) status.push('DEMO');
  if (gps.permission === 'denied') status.push('NO GPS PERMISSION');
  else if (!gps.satellitesFixed && !settings.demoMode) status.push('ACQUIRING GPS');
  else if (gps.accuracyM != null) status.push(`±${Math.round(gps.accuracyM)} m`);
  if (gps.headingDeg != null) status.push(compassPoint(gps.headingDeg));
  if (settings.obdEnabled && obd.status !== 'live') status.push(`OBD ${obd.status.toUpperCase()}`);
  if (settings.showTrip) {
    status.push(distanceLabel(gps.trip.distanceM, settings.unit));
    status.push(`MAX ${Math.round(speedFromMs(gps.trip.maxSpeedMs, settings.unit))}`);
  }

  const trip = nav
    ? [
        nav.eta,
        nav.remainingMinutes != null ? formatMinutes(nav.remainingMinutes) : null,
        nav.remainingM != null ? distanceLabel(nav.remainingM, settings.unit) : null,
      ].filter((value): value is string => Boolean(value))
    : [];

  const turn = nav?.distanceM != null
    ? distanceLabel(nav.distanceM, settings.unit)
    : (nav?.distanceText ?? '');
  const [turnValue, turnUnit] = turn.split(' ');

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg },
        overPosted || overSet
          ? { borderWidth: 8, borderColor: '#FF1E1E' }
          : null,
      ]}>
      <View
        style={[styles.mirror, settings.mirrored ? { transform: [{ scaleX: -1 }] } : null]}
        pointerEvents="none">
        {/* Left half: turn instructions */}
        <View style={[styles.turnPanel, { width: turnWidth, height: carHeight }]}>
          {nav ? (
            <>
              <View style={styles.distanceBar}>
                <DistanceBar
                  distanceM={approach.metres}
                  height={carHeight * 0.78}
                  color={tint}
                />
              </View>
              <RoadView
                maneuver={nav.maneuver}
                distanceM={approach.metres}
                width={turnWidth}
                height={carHeight}
                theme={theme}
                tint={tint}
                boardDistance={approach.animated}
              />
              <View style={styles.header}>
                {turnValue ? (
                  <View style={styles.turnRow}>
                    <Figures
                      value={turnValue}
                      fontSize={Math.min(turnWidth, carHeight) * 0.15}
                      color={tint}
                      filled={theme.solidFigures}
                    />
                    <Text allowFontScaling={false} style={[styles.turnUnit, { color: theme.dim }]}>
                      {turnUnit ?? ''}
                    </Text>
                  </View>
                ) : null}
                {nav.street ? (
                  <Text
                    allowFontScaling={false}
                    numberOfLines={1}
                    style={[styles.street, { color: theme.text }]}>
                    {nav.street}
                  </Text>
                ) : null}
                {nav.lane ? (
                  <Text allowFontScaling={false} style={[styles.lane, { color: tint }]}>
                    {LANE_LABEL[nav.lane]}
                  </Text>
                ) : null}
              </View>
            </>
          ) : null}
        </View>

        {/* 1px divider */}
        <View style={styles.divider} />

        {/* Right half: Car data */}
        <View style={[styles.carPanel, { width: carWidth, height: carHeight }]} pointerEvents="box-only">
          {/* Settings gear icon - top right */}
          <Pressable
            onPress={onOpenSettings}
            hitSlop={16}
            style={styles.settingsButton}
            accessibilityLabel="Settings">
            <Text style={[styles.settingsGlyph, { color: theme.text }]}>⚙</Text>
          </Pressable>

          {/* Speed - biggest number */}
          <View style={styles.speedContainer}>
            <SpeedReadout
              value={speed}
              unit={speedLabel(settings.unit)}
              color={overPosted || overSet ? theme.alert : tint}
              fontSize={Math.min(carWidth * 0.35, carHeight * 0.25)}
              theme={theme}
            />
            {limit != null ? (
              <View style={styles.limitContainer}>
                <Text style={[styles.limitLabel, { color: theme.dim }]}>LIMIT</Text>
                <Text style={[styles.limitValue, { color: overPosted ? theme.alert : tint }]}>
                  {limit}
                </Text>
              </View>
            ) : null}
          </View>

          {/* RPM bar under speed */}
          {showObd && (
            <RpmBar
              rpm={readings.rpm ?? null}
              redline={REDLINE_RPM}
              color={tint}
              width={Math.min(carWidth * 0.8, 360)}
              theme={theme}
            />
          )}

          {/* OBD tiles */}
          {showObd && tiles.length > 0 && (
            <View style={styles.tilesContainer}>
              {tiles.map((tile) => (
                <Tile
                  key={tile.label}
                  label={tile.label}
                  value={tile.value}
                  tone={tile.tone}
                  theme={theme}
                />
              ))}
            </View>
          )}

          {/* Status text */}
          <Text style={[styles.status, { color: theme.dim }]}>
            {status.join('  ·  ')}
          </Text>
        </View>
      </View>

      {/* Mirror flip button - outside mirrored layer */}
      <Pressable
        onPress={onOpenSettings}
        hitSlop={16}
        style={styles.outerSettingsButton}
        accessibilityLabel="Settings">
        <Text style={[styles.outerSettingsGlyph, { color: theme.text }]}>⚙</Text>
      </Pressable>
    </View>
  );
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mirror: { flex: 1, flexDirection: 'row' },
  turnPanel: { flexShrink: 0 },
  header: { position: 'absolute', top: 6, left: 0, right: 0, alignItems: 'center' },
  distanceBar: {
    position: 'absolute',
    left: 8,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    zIndex: 1,
  },
  turnRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  turnUnit: { fontSize: 15, fontFamily: FONT.label, letterSpacing: 1.2, paddingBottom: 6 },
  street: { fontSize: 17, fontFamily: FONT.label, letterSpacing: 0.4 },
  lane: { fontSize: 12, fontFamily: FONT.label, letterSpacing: 1.6, marginTop: 2 },
  divider: { width: 1, backgroundColor: '#1a1a1a' },
  carPanel: { flexShrink: 0, justifyContent: 'space-between', padding: 8 },
  speedContainer: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  limitContainer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  limitLabel: { fontSize: 11, fontFamily: FONT.label, letterSpacing: 1 },
  limitValue: { fontSize: 28, fontFamily: FONT.numeric, fontVariant: ['tabular-nums'] },
  tilesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 },
  status: { fontSize: 11, fontFamily: FONT.label, letterSpacing: 1.5, textAlign: 'center' },
  settingsButton: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', opacity: 0.5 },
  settingsGlyph: { fontSize: 16 },
  outerSettingsButton: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', opacity: 0.5 },
  outerSettingsGlyph: { fontSize: 16 },
});