# HUD screen brief — target look and what to add

Repo: github.com/Ethan-user/astra-hud (React Native / Expo, TypeScript).
Read `docs/HANDOVER.md` and `docs/GEAR-ADVICE-PLAN.md` first.

Goal: turn the current text-tile dashboard into the layout below, and add the
data it needs. Target mock: landscape phone, dark background (#0b0f14), one
card per panel with thin rounded borders (radius ~16, border #1e2733).

## 1. Missing today (everything below is new or restyled)

- Circular / arc gauges — today every reading is a text tile
- Current gear number + shift arrow (derived in gear.ts, never displayed)
- ECO n / PERF n pills (see GEAR-ADVICE-PLAN.md)
- Turbo boost (no PID in pids.ts)
- Throttle as a bar + % (PID exists, no bar)
- Coolant colour banding (currently red only >105 °C)
- DTC status pill (no DTC read)
- Nav pane: manoeuvre arrow illustration, road name, ETA + remaining
- Footer: SPEED • TRIP (trip distance not shown)

## 2. Layout

Landscape, two columns; left ~55%, right ~45%.

### Left column — navigation
- Top-left: big manoeuvre distance `350 yd` (44 px+), road name below `A41 London Rd`
- Under it: `ETA 19:14 • 4.2 mi remaining` in muted text
- Small green flag at top-right of the pane
- Centre: stylised road with a curved arrow (vector, not a raster map) —
  a lightweight SVG road + cyan arrow is enough
- Bottom bar: `SPEED: 42 MPH  •  TRIP: 12.4 MI`

### Right column — three card rows
1. **Drive card** (full width)
   - Big gear digit `4` in square brackets, `▲ SHIFT` beside it
   - Right: two pills, `ECO 5` (green) and `PERF 3` (orange), stacked
   - Bottom: `THROTTLE 38%` label, then a horizontal bar with the fill in green
2. **Two arc gauges** side by side
   - `COOLANT TEMP` — segmented arc, centre value `92 °C`, thermometer icon,
     band colour: blue < 60 °C, green 60–105 °C, red > 105 °C
   - `TURBO BOOST` — arc, centre `+0.8 BAR`
3. **Two tiles**
   - `BATTERY VOLTAGE` — `14.2V` + a state word (`Normal` / `Low` / `Charging`)
   - `RPM` — `2,150`, small `2.15k` secondary, and a `DTC: NONE` pill (green tick)

## 3. Data to add (src/obd/pids.ts)

| key | cmd | decode |
|---|---|---|
| map | 010B | kPa = A (if single byte) |
| baro | 0133 | kPa = A |
| dtcCount | 0101 | A & 0x7F = number of DTCs; bit 7 of A = MIL on |

- `boostBar = (map − baro) / 100` (baro defaults to 101 kPa if the ECU does not answer)
- DTC pill: `DTC: NONE` when count is 0, otherwise `DTC: n` in amber/red
- Throttle: existing 0111, already a %.

## 4. New modules

```
src/obd/shiftAdvice.ts      pure functions: rpmPerKmh, rpmAt, perfGear, ecoGear, advise()
src/components/ArcGauge.tsx   reusable segmented arc: value, min, max, steps, bands, label, unit, icon
```

- `ArcGauge` draws N tick segments around ~240°; each segment coloured by the
  band it falls in; centre value + unit; label above. Use `react-native-svg`
  (add the dependency) or plain Views if that is simpler — either is fine, but
  keep it one component reused by both gauges.
- `shiftAdvice.ts` takes `GearModel.ratios` from the learned gear model.
  No OBD, no React — testable with fixed arrays.
- Add `tests/shiftAdvice.test.ts` and `tests/arcGauge.test.ts` (segment colour
  for a few values, including the coolant band edges 59 / 60 / 105 / 106).

## 5. Settings

Add to `SettingsContext.tsx` (all with defaults, all existing behaviour kept):
`showShiftAdvice`, `ecoFloor` (1600), `perfCeiling` (6000), `showBoost`,
`showDtc`.

Everything must still respect the existing `mirror` setting — the whole screen
flips, gauges included (they are symmetrical, so only text and the road arrow
need care).

## 6. Order of work

1. Port the mock as static layout with hard-coded values (no data), screenshot it
2. Build `ArcGauge`, swap the static gauges for it
3. Add PIDs (map, baro, dtcCount) + decode tests
4. Add `shiftAdvice.ts` + tests, wire gear / ECO / PERF
5. Wire throttle bar, coolant bands, battery state, trip distance
6. Push → CI builds APK → install → check on the phone
7. Tighten spacing/typography against the mock

Constraints: keep it a phone screen (not tablet sizing), keep the dark theme,
no new dependencies beyond `react-native-svg`, and do not remove any existing
setting or widget file without replacing its function.
