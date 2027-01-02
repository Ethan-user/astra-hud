# Shift advice tuning — the plan (written 2 Jan 2027)

Status: **waiting on the OBD adapter + a Car Scanner log.** Nothing to build until the CSV exists.

## Where the app is today

- `src/obd/gear.ts` learns rpm-per-km/h ratios (saved on the phone, `drive-hud:gears:v1`) and
  `estimateGear()` turns them into a gear number.
- `src/obd/shiftAdvice.ts` is a **rule, not a model**: ECO = tallest gear keeping rpm ≥ 1,600
  (2,000 if throttle > 40 % or load > 50, hidden when coolant < 60 °C); PERF = shortest gear
  under 6,000 rpm. Shift arrow compares the current gear to those.
- Those 1,600 / 6,000 numbers are general starting values from Astra 1.6T published figures
  (torque plateau ~1,980–5,500, power peak 5,500, limiter ~6,500). They are **not measured on
  this car** and are not exposed in Settings.
- PIDs: rpm 010C, speed 010D, throttle 0111, load 0104, coolant 0105, intake 010F, ambient 0146,
  fuel 012F, map 010B, baro 0133, dtc 0101, voltage ATRV. **No MAF (0110) yet** — not needed if
  the data comes from Car Scanner.

## Why a rule isn't "optimal"

The proper answer is an engine efficiency map:

- **ECO** = minimum fuel per km = lowest **BSFC** (fuel per unit power) at the power actually
  needed. Needs a BSFC surface over rpm × load.
- **PERF** = maximum wheel force at this speed. `force ∝ torque(rpm) × gear ratio`; the learned
  rpm/km-h ratio *is* the overall ratio, so no wheel radius needed. Needs a torque-vs-rpm curve.

Neither exists without data, and the car cannot report torque or BSFC — only air/fuel/rpm/load.

## The one-time data collection (no code)

Use **Car Scanner ELM OBD2** (already installed) — it logs to CSV and has all these PIDs.
Torque Pro (~£4) is the fallback if Car Scanner's logging is behind the paywall.

Log at the fastest rate Car Scanner allows, with these channels:

**RPM, speed, MAP, MAF, throttle, coolant**  (MAF is the key one — 0110)

Two kinds of run, in the same session:

1. **Normal driving, ~10–15 min** — steady speeds in each gear, some gentle acceleration.
   This feeds the fuel-per-power (BSFC) surface.
2. **One wide-open-throttle pull per gear in 2nd, 3rd and 4th** — pedal to the floor from about
   1,500 rpm to about 5,500–6,000 rpm, then lift, 3–5 seconds each. This feeds the torque curve.
   - On a legal 60/70 road, quiet, dry, engine warm (coolant 80–90 °C).
   - No need to hit the limiter; OBD logs the whole curve.
   - ECU often limits boost in 1st/2nd — 3rd and 4th give the honest curve.

Then export the CSV from Car Scanner and hand it over.

## What happens when the CSV arrives

1. Fit the torque curve from the WOT pulls:
   `torque(Nm) ≈ (MAP − 1 bar) × 12.7` for the 1.6 (BMEP basis), vs rpm.
2. Fit fuel-per-power from the normal driving: `fuel g/s ≈ MAF / 14.7`, power from step 1.
3. Reduce both to shift points: an upshift rpm per gear for ECO, and a downshift/crossover rpm
   per gear for PERF (the point where `torque(rpm_g) × ratio_g` falls below the next gear's).
4. **One code change**: replace the thresholds in `src/obd/shiftAdvice.ts` with those fitted
   numbers (likely one array of shift rpms per gear, or a small speed→gear table per mode).
   Delete the fixed 1,600/6,000 constants. Keep `advise()`'s signature and tests.
5. `npm run typecheck && npm test`, push, CI builds the APK, send it.

No new PID, no live fuel maths, no logger in the app — the app just follows this car's fitted
numbers. If the CSV turns out too noisy, fall back to the rule and say so rather than shipping
garbage.
