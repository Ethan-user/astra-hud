# HUD restyle prompt (paste into the coding agent)

Use the attached mock as the target. Repo: github.com/Ethan-user/astra-hud
(Expo 57, RN 0.86, TypeScript, react-native-svg already installed).
Read `docs/HANDOVER.md`, `docs/GEAR-ADVICE-PLAN.md` and `src/screens/HudScreen.tsx` first.

Task: change the landscape HUD to match the mock, following the repo's existing
conventions rather than introducing new ones.

## Conventions to match (from the existing code)

- One component per file in `src/components/`, `export function Name({ ... }: { ... })`,
  props typed inline, `theme: Theme` passed in as a prop
- Colours only from `Theme` — `theme.bg / tint / text / dim / border / surface / alert`.
  Do **not** hard-code the mock's cyan / green / orange: map accent to `theme.tint`,
  muted text to `theme.dim`, "in range / eco" to `theme.tint`, "hot / fault" to `theme.alert`
- Fonts only from `FONT` (`display` / `numeric` / `label`), `allowFontScaling={false}`
  on every `<Text>`
- `StyleSheet.create` at the bottom of each file; vectors via `react-native-svg`;
  numbers through `src/units.ts` helpers
- No new dependencies. Night (red on black) / day (black on yellow) palette
  derivation in `src/theme.ts` stays as is

## Changes to the mock, panel by panel

1. **Layout** — left column ~55% navigation, right column ~45% three stacked
   cards. Today the road occupies 55% and the speed readout fills the rest.
   Move the speed out of its own half into a footer strip at the bottom-left:
   `SPEED: 42 MPH • TRIP: 12.4 MI` (trip distance is new — derive from
   `gps.trip`, not a new PID).
2. **Navigation pane** — keep `RoadView` (it already draws the road, the
   chevrons and the warning sign). Add, over it: distance `350 yd` in
   `FONT.display` top-left, road name below it, `ETA 19:14 • 4.2 mi remaining`
   in `theme.dim`, and a small flag glyph top-right.
3. **Drive card (new, full width)** — big current gear digit from
   `obd.gear` inside bracket glyphs, `▲ SHIFT` arrow, two pills `ECO n`
   (outline) and `PERF n` (filled), and a `THROTTLE 38%` bar. Use
   `shiftAdvice.ts` for ECO/PERF (see GEAR-ADVICE-PLAN.md).
4. **Two arc gauges (new component `ArcGauge.tsx`)** — segmented arc of ~24
   ticks over 240°, centre value + unit, label above:
   - `COOLANT TEMP` — 92 °C, tick colour by band: < 60 dim, 60–105 tint, > 105 alert
   - `TURBO BOOST` — `+0.8 BAR`
5. **Two tiles (restyle existing `Tile`)** — `BATTERY VOLTAGE` 14.2V + state word
   (`Normal` / `Low`), and `RPM` 2,150 with a `DTC: NONE` pill (green tick when 0).

## What to add

- `src/obd/shiftAdvice.ts` + `tests/shiftAdvice.test.ts` — `rpmPerKmh`, `rpmAt`,
  `perfGear`, `ecoGear`, `advise()`; pure functions, fed the learned
  `GearModel.ratios`
- New PIDs in `src/obd/pids.ts` (with decode tests):
  `map` 010B, `baro` 0133, `dtcCount` 0101 (A & 0x7F = count, bit 7 = MIL)
  → boost bar = `(map − baro) / 100`, baro defaults to 101 if unanswered
- `src/components/ArcGauge.tsx`
- Settings in `SettingsContext.tsx` (defaults, existing keys untouched):
  `showShiftAdvice`, `ecoFloor` 1600, `perfCeiling` 6000, `showBoost`, `showDtc`
- Everything must honour the existing `mirror` setting — the whole screen flips

## Done when

`npm run typecheck && npm test` pass, a 1280×720 landscape screenshot matches the
mock, and CI builds the APK.
