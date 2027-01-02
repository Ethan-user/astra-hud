import * as Brightness from 'expo-brightness';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DistanceBar } from '../components/DistanceBar';
import { Figures } from '../components/Figures';
import { GaugesCard } from '../components/GaugesCard';
import { GearCard } from '../components/GearCard';
import { RoadView } from '../components/RoadView';
import { useSpeed } from '../location/useSpeed';
import { useNavInstruction } from '../nav/useNavInstruction';
import { useTurnDistance } from '../nav/useTurnDistance';
import { boostBar } from '../obd/pids';
import { advise } from '../obd/shiftAdvice';
import { useObd } from '../obd/useObd';
import { useSettings, useTheme } from '../settings/SettingsContext';
import { useQuietMode } from '../settings/useQuietMode';
import { useSpeedLimit } from '../speed/useSpeedLimit';
import { FONT } from '../typography';
import { compassPoint, distanceLabel, kmhTo, speedFromMs, speedLabel } from '../units';

const LANE_LABEL = { left: 'KEEP LEFT', center: 'MIDDLE LANE', right: 'KEEP RIGHT' } as const;

const PANEL_PAD = 8;
const CARD_GAP = 8;
const GEAR_CARD_FRACTION = 0.3;

export function HudScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { settings } = useSettings();
  const { theme, tint } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The root SafeAreaView already pads by the insets, so the space the HUD can
  // actually draw in is the window minus them. In landscape the camera cutout
  // takes a chunk off one side; using the raw window width pushed the right
  // half off the screen.
  const usableWidth = width - insets.left - insets.right;
  const usableHeight = height - insets.top - insets.bottom;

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
  const turnWidth = usableWidth * 0.5;
  const carWidth = usableWidth * 0.5;
  const carHeight = usableHeight;

  const { readings } = obd;
  const showObd = settings.obdEnabled && obd.status === 'live';

  // Shift advice uses the OBD speed for both learning and advice, so the
  // ratios and the recommendation always come from the same source.
  const speedKmh =
    readings.speed ?? (gps.speedMs == null ? 0 : gps.speedMs * 3.6);
  const advice = showObd
    ? advise({
        speedKmh,
        rpm: readings.rpm ?? 0,
        ratios: obd.ratios,
        load: readings.load ?? null,
        throttle: readings.throttle ?? null,
        coolant: readings.coolant ?? null,
      })
    : { current: null, eco: null, perf: null, shift: null };

  const gearCardHeight = Math.round(carHeight * GEAR_CARD_FRACTION);
  const gaugesHeight =
    carHeight - PANEL_PAD * 2 - gearCardHeight - CARD_GAP - 16;
  const gaugeFromWidth = (carWidth - PANEL_PAD * 2 - 20 - 24) / 2;
  const gaugeFromHeight = (gaugesHeight - 20 - 26) / 2;
  const gaugeSize = Math.max(70, Math.min(gaugeFromWidth, gaugeFromHeight));

  const status: string[] = [];
  if (settings.demoMode) status.push('DEMO');
  if (gps.permission === 'denied') status.push('NO GPS PERMISSION');
  else if (!gps.satellitesFixed && !settings.demoMode) status.push('ACQUIRING GPS');
  if (gps.headingDeg != null) status.push(compassPoint(gps.headingDeg));
  if (settings.obdEnabled && obd.status !== 'live') status.push(`OBD ${obd.status.toUpperCase()}`);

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

  const footerSpeed = speed == null ? '–' : `${Math.round(speed)} ${speedLabel(settings.unit).toUpperCase()}`;
  const footerTrip = settings.showTrip
    ? `  ·  TRIP: ${distanceLabel(gps.trip.distanceM, settings.unit).toUpperCase()}`
    : '';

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
                {trip.length > 0 ? (
                  <Text
                    allowFontScaling={false}
                    numberOfLines={1}
                    style={[styles.tripLine, { color: theme.dim }]}>
                    {trip.join(' · ')}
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

          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              styles.speedFooter,
              { color: overPosted || overSet ? theme.alert : theme.text },
            ]}>
            SPEED: {footerSpeed}
            {footerTrip}
          </Text>
        </View>

        {/* 1px divider */}
        <View style={styles.divider} />

        {/* Right half: Car data */}
        <View
          style={[styles.carPanel, { width: carWidth, height: carHeight }]}
          pointerEvents="box-only">
          <GearCard
            gear={advice.current}
            shift={advice.shift}
            eco={advice.eco}
            perf={advice.perf}
            throttle={showObd ? (readings.throttle ?? null) : null}
            theme={theme}
            height={gearCardHeight}
          />

          <GaugesCard
            coolant={showObd ? (readings.coolant ?? null) : null}
            coolantUnit={settings.fahrenheit ? '°F' : '°C'}
            boost={showObd ? boostBar(readings) : null}
            rpm={showObd ? (readings.rpm ?? null) : null}
            fuel={showObd ? (readings.fuel ?? null) : null}
            voltage={showObd ? (readings.voltage ?? null) : null}
            dtc={showObd ? (readings.dtc ?? null) : null}
            theme={theme}
            gaugeSize={gaugeSize}
            footerSize={Math.max(11, carHeight * 0.016)}
          />

          <Text style={[styles.status, { color: theme.dim }]}>
            {status.join('  ·  ')}
          </Text>
        </View>
      </View>

      {/* Settings button - outside mirrored layer */}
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
  tripLine: { fontSize: 13, fontFamily: FONT.label, letterSpacing: 0.4, marginTop: 2 },
  lane: { fontSize: 12, fontFamily: FONT.label, letterSpacing: 1.6, marginTop: 2 },
  speedFooter: {
    position: 'absolute',
    left: 12,
    bottom: 10,
    fontSize: 16,
    fontFamily: FONT.label,
    letterSpacing: 1.2,
  },
  divider: { width: 1, backgroundColor: '#1a1a1a' },
  carPanel: {
    flexShrink: 0,
    padding: PANEL_PAD,
    gap: CARD_GAP,
  },
  status: { fontSize: 11, fontFamily: FONT.label, letterSpacing: 1.5, textAlign: 'center' },
  outerSettingsButton: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
  },
  outerSettingsGlyph: { fontSize: 20 },
});
