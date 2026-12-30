# Optimal gear advice — plan

Goal: the HUD shows two numbers, **ECO n** and **PERF n** — the gear to be in for
fuel economy and the gear to be in for acceleration, at the current speed — plus
a shift indicator when the current gear differs.

Scope note: no OBD-II PID reports the selected gear. Everything here is derived
from engine speed (`010C`) and road speed.

## 1. What we already have

- `src/obd/gear.ts` already **learns** the gear ratios at runtime. It stores
  `ratios: number[]` in **rpm per km/h**, highest first, matched by
  `rpm / speedKmh` within a 9% tolerance; `estimateGear()` returns the 1-based
  index. Nothing needs to be typed in by hand for the app to know the gears.
- `src/obd/pids.ts` has rpm, speed, coolant, intake, ambient, throttle, load,
  fuel, plus adapter voltage.
- `src/screens/HudScreen.tsx` builds a `tiles[]` array, each `{label, value,
  tone}`, rendered in a wrapping row. `tone` is the existing colour hook.

## 2. Maths

For gear ratio `g`, final drive `fd`, and tyre rolling circumference `C` (m):

```
rpm/km/h = g * fd * 60 / (3.6 * C)
```

Working example (M32-ish ratios from an Insignia 1.6T: 4.273, 2.353, 1.475,
1.067, 0.875, 0.744; fd 3.941; C = 2.0 m):

| speed | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 30 km/h | 4210 | 2318 | 1453 | 1051 | 862 | 733 |
| 50 km/h | — | 3864 | 2422 | 1752 | 1437 | 1222 |
| 70 km/h | — | 5409 | 3391 | 2453 | 2012 | 1710 |
| 100 km/h | — | — | 4844 | 3504 | 2874 | 2443 |
| 130 km/h | — | — | 6297 | 4555 | 3736 | 3176 |

Those are **illustrative only** — the app's learned rpm/km/h values replace them.

### Performance gear
Lower gear = more wheel torque (torque × ratio). So the performance gear is the
**lowest gear that still keeps the engine under the rev limit**:

```
perf = lowest gear g where rpm(speed, g) <= PERF_CEILING   (start 6,000)
```

Above ~3,000 rpm and below ~5,800 rpm the engine is in its fat band (torque
plateau is roughly 1,980–5,500 rpm on this engine — see §4), so any gear
satisfying the ceiling is a good acceleration gear.

### Eco gear
Highest gear that does **not** labour the engine:

```
eco = highest gear g where rpm(speed, g) >= ECO_FLOOR      (start 1,600)
```

Refinements that stop it giving silly advice:
- If `load` (PID 0104) > ~50% or throttle > ~40%, raise the floor (lugging under
  load is what actually harms the engine and economy) — e.g. floor = 2,000.
- If coolant < 60 °C, suppress the eco number (cold engine).
- Only advise an upshift when the next gear also clears the floor.

### Shift indicator
```
delta = currentGear - targetGear        →  show ▼ when > 0, ▲ when < 0
```
Show the arrow only when |delta| ≥ 1 and the two agree for ~1 s (avoid flicker
on gear changes).

## 3. What data we need from the car (the research list)

| item | how to get it | needed for |
|---|---|---|
| Tyre size → circumference | read the sidewall (e.g. 205/55R16 or 225/45R17), or handbook | rpm maths (though the learned ratio absorbs errors) |
| Redline / rev limit | handbook — Z16LET is around 6,500 | `PERF_CEILING` |
| Torque peak band | handbook / published spec | choosing thresholds (see §4) |
| Gear ratios + final drive | best-effort table for the Astra H 1.6T M32; the learner corrects it | a cold-start default before learning |
| Supported PIDs | query `0100` (mode 01 supported PIDs) once an adapter is connected | confirms MAP/MAF/timing on this ECU |

The last row is the one real blocker: **no adapter yet**, so no live
`0100`/`010B` verification. Everything else can be built and unit-tested
offline against the learned ratios.

## 4. Engine numbers to confirm before setting thresholds

Published Z16LET figures (1.6 turbo, 180 PS / 132 kW at 5,500 rpm, 230 Nm at
1,980–5,500 rpm) — treat as a starting point, confirm against the handbook:
- torque plateau 1,980–5,500 rpm → perf gear wants ≥ ~2,000
- power peak 5,500 → upshift point ~5,800–6,000
- limiter ~6,500 → hard ceiling 6,300
- idle ~750–800 rpm → anything below 900 is unsteady (already excluded in
  `gear.ts`)

## 5. New PIDs (the "new OBD2 data")

Recommended additions to `src/obd/pids.ts`:

| key | command | why | decode |
|---|---|---|---|
| map | 010B | boost / engine load, drives eco floor | kPa = A (or A*256+B) |
| maf | 0110 | airflow → real fuel flow, better than load % | g/s = (A*256+B)/100 |
| timing | 010E | knock/load proxy, fun | ° = A/2 − 64 |
| baro | 0133 | boost = map − baro | kPa |
| stft | 0106 | fuel trim, diagnostic colour | % |
| ltft | 0107 | fuel trim, diagnostic colour | % |

Each is one object in `PIDS` plus a `key` in the `ObdKey` union; the decode
formulas are in SAE J1979 and the existing file documents them.

## 6. Code layout (proposed)

```
src/obd/
  gear.ts            (existing) learn + estimateGear
  shiftAdvice.ts     NEW  pure functions, no React, no BLE
    rpmPerKmh(g)                  → number
    rpmAt(speedKmh, rpmPerKmh)
    perfGear(speedKmh, ratios, ceiling)
    ecoGear(speedKmh, ratios, floor)
    advise({speedKmh, rpm, ratios, load, coolant}) → {
      current, perf, eco, shift: 'up' | 'down' | null
    }
tests/shiftAdvice.test.ts   NEW  table-driven cases at 30/50/70/100 km/h
```

`shiftAdvice.ts` takes `ratios` from the learned `GearModel`, so the whole
module is testable with fixed arrays.

## 7. UI

Two new tiles in the existing wrapping row, e.g.

```
ECO 5      PERF 3      ▲
```

- `ECO` tone: normal when the current gear equals it, muted otherwise.
- `PERF` tone: accent when a downshift is available.
- Arrow tile: `▲` when current < target, `▼` when current > target.
- Hide both when `estimateGear` is null (ratios not learned yet).

## 8. Settings

Add to `SettingsContext.tsx` `Settings` (all with defaults):
- `showShiftAdvice: boolean` (default true)
- `ecoFloor: number` (default 1600 rpm)
- `perfCeiling: number` (default 6000 rpm)
- `shiftMinRpm: number` (default 900; already implied by gear.ts)

## 9. Build order

1. `shiftAdvice.ts` + tests (no device needed) — the maths and thresholds.
2. Add the new PIDs to `pids.ts` + a decode test for each.
3. Wire tiles into `HudScreen.tsx`.
4. Settings fields.
5. Push → CI → APK → `adb install` → drive test.
6. On the first drive check: learned ratios vs the table in §2; `0100`
   supported-PID mask; then tune `ecoFloor`/`perfCeiling` against feel.

Effort: steps 1–4 are a small PR (roughly 250–350 lines including tests).
The road-test tuning is the only part that needs the car and the adapter.

## 10. Risks / things that will bite

- **Ratios unlearned on first drive** → advice is hidden until at least 2–3
  gears are seen; that is already how `estimateGear` behaves.
- **Speed source mismatch**: the HUD's speed may come from GPS while ratios are
  learned from OBD speed (or vice versa). Pick one (OBD `010D` is slightly
  lagged, GPS is smoother) and use it for both learning and advice.
- **Ratio drift on hills** — the 5% running average in `gear.ts` handles noise
  but a slipping clutch would poison it; the existing `isSteady` guard covers
  most of it.
- **Advice fatigue** — a constantly flickering arrow is worse than none; only
  show when stable for a second.
