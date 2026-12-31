# HUD layout brief — landscape split: turn panel left, gauges right

Status: UI only. No map library, no Google API key, no network. The turn panel
comes from the existing `modules/nav-link` notification stream, not an SDK.

Repo: `C:\Users\UKGC\astra-hud` (Expo SDK 58, React Native 0.88, TypeScript).
Dev server: `npx expo start --lan`.

This brief supersedes the earlier "map placeholder on the left" one. There is no
map, and no `MapPanel` component — that placeholder is deleted. Do not reintroduce it.

## The screen

Always **landscape**, mounted sideways. Two columns, left ~50% / right ~50%,
1px vertical divider, nothing crossing it.

```
┌────────────────────────────────┬─────────────────────────────────┐
│ 350 yd        (largest)        │ ┌─────────────────────────────┐ │
│ A41 LONDON RD   (caps)         │ │ [ 4 ]   ▲ SHIFT  (ECO 5)(PERF 3)│
│ ETA 19:14 · 4.2 mi remaining   │ │         THROTTLE          38%│ │
│                                │ │         ▓▓▓▓▓▓░░░░░░░░░     │ │
│        road perspective        │ └─────────────────────────────┘ │
│        (chevrons, sign)        │ ┌─────────────────────────────┐ │
│                                │ │   ◔ 92 °C      ◔ +0.8 BAR   │ │
│                                │ │   ◔ 2,150      ◔ 62%        │ │
│ SPEED: 42 MPH · TRIP: 12.4 MI  │ │     14.2V · DTC NONE        │ │
└────────────────────────────────┴─────────────────────────────────┘
      left half: turn panel            right half: gauges
```

## Left half — turn panel

Reuses the existing nav UI (already wired to `useNavInstruction` /
`useTurnDistance`). When there is no active instruction, render the panel's
frame empty — no placeholder art, no label.

1. **Turn distance**, top-left, largest text on the left: value + unit on one
   line (`Figures` for the number, unit in `FONT.label`).
2. **Road name** below it, uppercase, one line, clipped with `numberOfLines={1}`.
3. **Trip line** below that: `ETA 19:14 · 4.2 mi remaining` — ETA, then remaining
   time, then remaining distance, joined with `·`, in the dim ink.
4. **Road perspective** (`RoadView` + chevrons + horizon sign) filling the rest of
   the panel, as it does today. Keep `DistanceBar` on the left edge if it still
   reads cleanly; drop it if it crowds the distance text.
5. **Footer**, bottom-left: `SPEED: 42 MPH · TRIP: 12.4 MI` — the big
   `SpeedReadout` on the right is **gone**; speed is this one line now. Speed
   alert still turns it (and the 8px screen border) to `theme.alert`.

The speed-limit sign is not in this design. Stop rendering `SpeedLimitSign`
(keep the file), but keep `useSpeedLimit` so over-limit still drives the red border
and alert colour.

## Right half — two cards

Two stacked rounded cards, 1px `theme.border`, corner radius ~16, ~12px outer gap,
~12px padding inside. **Card 1 ≈ 30% height, Card 2 ≈ 70%.**

### Card 1 — gear, shift, throttle

- **Gear** on the left: single digit inside tall square brackets — `[ 4 ]` — the
  biggest thing in the card. `–` when the gear is unknown (`gear.ts`).
- Right of the gear, a row:
  - `▲ SHIFT` indicator — only shown when `gear.ts` says shift; hidden otherwise
    (keep the arrow colour = `theme.tint`, no animation).
  - Two pills: `ECO 5` and `PERF 3`. The **active** one is filled `theme.tint`
    with `theme.bg` text; the inactive one is outlined `theme.border` with
    `theme.tint` text. The number is the recommended gear for that mode.
    Hide a pill when its recommendation is unknown.
- Below the pills: `THROTTLE` (label, left) and `38%` (right), then a rounded
  progress bar — filled `theme.tint` on `theme.surface`, height ~6px, full width
  of the card's text column.

### Card 2 — four arc gauges

A 2×2 grid of circular arc gauges, equal size, ~10px apart:

| Position | Value | Unit line |
|---|---|---|
| top-left | `92` | `°C` (coolant) |
| top-right | `+0.8` | `BAR` (boost; `+` sign shown, `–` when negative) |
| bottom-left | `2,150` | `RPM` above, `x1000 r/min` below the number |
| bottom-right | `62%` | `FUEL` label above the number |

Gauge shape: an open ring — a ~270° arc with a gap at the bottom — drawn on a
`theme.surface` track with the value portion in `theme.tint`, tick marks at the
clock positions, the value centred inside in `FONT.numeric`, the small label
above/below it. Coolant turns `theme.alert` above 105 °C, fuel below 12%.

**Footer of card 2**: a hairline `theme.border` rule, then one centred line:
`14.2V · DTC NONE` (voltage, then `DTC NONE` or the fault count).

## Hard constraints

- **Landscape only.** `"orientation": "landscape"` in `app.json` plus the runtime
  lock in `HudScreen` (`expo-screen-orientation`). Portrait must never render.
- **Flat ink on black, no decoration**: no gradients, glow, shadows, opacity
  ramps. Everything derives from `theme.tint` / `theme.bg` via `theme.ts`, so the
  palette picker keeps working. The mock-up's blue is the night palette's ink
  (`DEFAULT_PALETTES.night.ink`), not a hard-coded colour.
- **Mirror flip** (`settings.mirrored`, `scaleX: -1`) and all existing settings
  keep working — do not break `SettingsContext`. The settings gear stays
  reachable, top-right, outside the mirrored layer.
- Two text sizes only per card: value, label. Nothing smaller than ~12px.
- Keep the app running on `demoTransport` (no OBD adapter) — the arc gauges and
  gear card must render with demo values.
- `npm run typecheck` and `npm test` must pass before commit.
- Do not delete `RoadView`, `DistanceBar`, `RoadSign`, `SpeedLimitSign` or
  `Figures`; just stop rendering what this design drops.
- Do not touch `LICENSE` or the upstream copyright.

## Files

- `src/screens/HudScreen.tsx` — the split layout.
- `src/components/ArcGauge.tsx` — **new**: one circular arc gauge.
- `src/components/GearCard.tsx` — **new**: card 1 (gear, shift, pills, throttle).
- `src/components/GaugesCard.tsx` — **new**: card 2 (2×2 gauges + footer line).
- `src/components/TurnPanel.tsx` — **new**: the left panel (pull it out of
  `HudScreen` if it gets long; it wraps `RoadView`, `Figures`, the trip line and
  the speed/trip footer).
- `src/theme.ts` — night ink to the mock-up blue.
- `app.json` — orientation.
- `docs/HANDOVER.md` — data flow if you need it.

## Done when

1. Opens landscape; left = turn panel with distance, road, ETA line, road view,
   `SPEED: … · TRIP: …` footer; right = gear card over the four-gauge card.
2. Everything derived from `theme` tokens; mirror flip still flips the whole
   mirrored layer and leaves the settings gear alone.
3. Typecheck + tests pass; no console errors; renders with demo OBD values.
4. Nothing overlaps or clips at 2400×1080 and 1920×1080.
