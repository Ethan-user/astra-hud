# HUD layout brief — landscape split: map left, car right

Status: UI only. Backend / real map / OBD work comes later.

Repo: `C:\Users\UKGC\astra-hud` (Expo SDK 58, React Native 0.88, TypeScript).
Dev server: `npx expo start --lan`, phone opens `exp://192.168.1.73:8081`.

## The change

The screen is always used **landscape**, mounted sideways in the car. Make the HUD a
two-column split instead of the current full-bleed stack:

```
┌───────────────────────────┬───────────────────────────┐
│                           │        SPEED (big)        │
│         MAP AREA          │  gear pill  ▲ ▼   rpm bar │
│      (left, ~50%)         │   coolant   boost   fuel  │
│                           │        volts / dtc        │
└───────────────────────────┴───────────────────────────┘
             left half                right half
```

- Left ~50% = map panel. **Placeholder for now** — no `react-native-maps`, no Google
  API key, no network. Just a full-height dark panel with a subtle grid/roads texture
  and a small "MAPS" label so the layout reads correctly. It must be a separate
  component (`src/components/MapPanel.tsx`) with a clean props boundary so real maps
  can be dropped in later without touching the right side.
- Right ~50% = all car data, stacked vertically, readable at a glance:
  1. Speed — the biggest number on screen (keep `SpeedReadout`).
  2. Gear advice pill (ECO / PERF + ▲▼) if `gear.ts` gives one; hide when unknown.
  3. RPM bar (`RpmBar`) under the speed.
  4. Row of smaller tiles: coolant (with cold/normal/hot banding), boost, fuel, volts.
- 1px vertical divider between the halves, nothing else crossing it.

## Hard constraints

- **Landscape only.** Set `"orientation": "landscape"` in `app.json` and lock at runtime
  with `expo-screen-orientation` in `HudScreen` (it is already a dependency). Portrait
  must never render.
- Two colours only: flat blue on black. No gradients, no glow, no opacity ramps, no
  in-between blue-greys. Use the existing tokens in `src/theme.ts` / `src/color.ts`.
- Keep everything readable in a windscreen reflection: high contrast, no thin 1px text.
- Mirror flip and the existing settings must still work — do not break `SettingsContext`.
- Settings need to stay reachable: small gear icon top-right of the car panel (no
  on-screen chrome otherwise).
- Do not delete the old components (`RoadView`, `DistanceBar`, `SpeedLimitSign`,
  `RoadSign`) — just stop rendering them in the new layout.
- App must still run with `demoTransport` (no OBD adapter attached).
- `npm run typecheck` and `npm test` must pass before you commit.
- Commit with a clear message; do not touch `LICENSE` or the upstream copyright.

## Files

- `src/screens/HudScreen.tsx` — the split layout lives here.
- `src/components/MapPanel.tsx` — new placeholder component.
- `src/components/*` — existing widgets, reuse as-is where possible.
- `app.json` — orientation.
- `docs/HANDOVER.md` — read this first for the data flow.

## Done when

1. App opens landscape, split 50/50, map placeholder left, car data right.
2. Speed is the dominant number; coolant shows a healthy-range indication.
3. Typecheck + tests pass; no console errors in Expo Go.
4. Nothing on screen overlaps or clips at 2400x1080 and at 1920x1080.
