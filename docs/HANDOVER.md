# Handover brief — what this app is and how it works

Written for an AI coding agent or a human picking this repo up cold. Read this,
then the files listed under **Reading order**. Everything below is verifiable
from the code; if anything here disagrees with the source, the source wins and
this file should be corrected.

## 1. What it is

`astra-hud` is a personal fork-by-copy of [Tudor077/drive-hud](https://github.com/Tudor077/drive-hud) (MIT).
It is an Android app that turns a phone lying flat on a dashboard into a
windscreen head-up display: the screen is mirrored left-to-right, and the glass
shows the reflection the right way round.

The owner's car is a 2008 Vauxhall Astra H SRi 1.6T. The HUD shows a big speed
readout, Google Maps turn instructions (parsed out of the notification stream,
not an SDK), and OBD-II engine tiles read from a Bluetooth LE ELM327 adapter.

The upstream project is kept as the `upstream` git remote so its changes can be
pulled in. `origin` is `Ethan-user/astra-hud`.

## 2. Stack and build

- React Native via **Expo**, plain TypeScript, no navigation library — one
  screen plus a settings screen.
- One small **native Kotlin module** in `modules/nav-link/` (a
  `NotificationListenerService`) because reading notification text needs a
  native service. Everything else is JS.
- `react-native-ble-plx` for Bluetooth LE.
- Build: GitHub Actions (`.github/workflows/android.yml`). On every push to any
  branch it runs `npm ci`, `npm run typecheck`, `npm test`, then
  `expo prebuild` and a Gradle `assembleRelease`, and uploads the APK as a run
  artefact. Pushing a `v*` tag or dispatching the workflow with a `release_tag`
  publishes a GitHub Release with the APK attached.
- No Android SDK is needed locally; the build happens on GitHub's runners.
- `app.json` holds the Expo config, including the `ble-plx` config plugin
  (`neverForLocation`, so no location permission is needed just to scan).

## 3. Data flow, in order

### 3.1 Phone <-> adapter (`src/obd/bleTransport.ts`)
Scans BLE, keeps only device names matching a regex of ELM327 clone names
(`obd|elm|vgate|konnwei|vlink|obdlink|...`), connects, and exposes a small
transport: write ASCII commands, receive notify callbacks. Implements the
`ObdTransport` interface defined in `src/obd/transport.ts`. `demoTransport.ts`
is a fake implementation used for development without a car.

### 3.2 Protocol (`src/obd/elm327.ts`)
`ObdSession` owns the conversation. It sends the init ritual
`ATZ, ATE0, ATL0, ATS0, ATH0, ATSP0` (reset, echo off, linefeeds off, spaces
off, headers off, let the adapter pick the protocol), then round-robins the
PIDs, each at its own `refreshMs`, because the bus is serial and slow. A PID
that answers `NO DATA` three times is dropped for the session.

### 3.3 PIDs (`src/obd/pids.ts`)
The registry. Each entry is `{ key, command, label, refreshMs, decode }`:

| key | command | what |
|---|---|---|
| rpm | 010C | engine speed |
| speed | 010D | ECU speed |
| throttle | 0111 | throttle position % |
| load | 0104 | calculated engine load % |
| coolant | 0105 | **engine coolant temperature**, °C = A − 40 |
| intake | 010F | intake air temp |
| ambient | 0146 | outside air temp |
| fuel | 012F | fuel level % |

Battery voltage is separate: the adapter answers `ATRV` (not a PID), parsed by
`parseVoltage`. `parsePidResponse` turns a reply like `410C1AF8` into payload
bytes and discards `NO DATA` / `STOPPED` / `ERROR` noise.

**Adding a reading is one object in this array** plus a line in the UI. Boost
would be `010B` (MAP) minus barometric `0133`, or just subtract a constant.

### 3.4 State (`src/obd/useObd.ts`, `src/obd/gear.ts`)
A hook holds a `Partial<Record<ObdKey, number>>` of latest readings plus a
status (`idle | connecting | initialising | live | error`). `gear.ts` infers a
gear from rpm and speed.

### 3.5 Screen (`src/screens/HudScreen.tsx`)
Decides the layout from screen dimensions and `settings.landscape`. Builds an
array of tiles (`label`, `value`, optional `tone` for colour) and renders them
in a wrapping row. `tone` is currently only used to turn coolant red above
105 °C, fuel red below 12 %, and battery red below 11.9 V — this is the hook for
range/band colouring.

Widgets are one file each in `src/components/`: `SpeedReadout`, `RpmBar`,
`Tile`, `RoadView`, `RoadSign`, `SpeedLimitSign`, `DistanceBar`, `Figures`,
`ColorGrid`.

### 3.6 Settings (`src/settings/SettingsContext.tsx`)
One typed `Settings` object persisted to AsyncStorage under
`drive-hud:settings:v1`: units, fahrenheit, `mirrored`, orientation, theme mode
and palettes, brightness, speed alert, OSM speed limits, quiet mode, OBD on/off
and remembered device, demo mode, nav on/off, trip display.

### 3.7 Navigation (`src/nav/`)
Google Maps is not integrated by API. `modules/nav-link` listens to Android
notifications, and `parseInstruction.ts` / `projection.ts` / `useTurnDistance.ts`
turn the text into a turn arrow and a distance countdown.

## 4. Tests

`npm test` (jest, in `tests/`) covers pure logic only: PID parsing, gear, nav
parsing, projection, sun position, max speed, colour. No device or BLE tests.

## 5. Reading order for a newcomer

1. `README.md` — the upstream author's own explanation.
2. `src/obd/pids.ts` — the reading registry, and the clearest single file.
3. `src/obd/elm327.ts` — the polling loop.
4. `src/obd/bleTransport.ts` — the Bluetooth side.
5. `src/screens/HudScreen.tsx` — how readings become pixels.
6. `src/settings/SettingsContext.tsx` — what is configurable.
7. `.github/workflows/android.yml` — how a push becomes an APK.

## 6. What is known to be wanted next

Not implemented yet, listed so the next agent does not have to re-derive it:

- Band/range colouring for coolant and other readings (cold / normal / hot),
  not just a single red threshold.
- More readings: boost (MAP − baro), MAF g/s, fuel trims, timing advance,
  lambda, catalyst temperature.
- A better layout: the speed number currently dominates and the rest is a
  wrapping row of small text tiles; proper dials/arcs were discussed.
- The OBD adapter is Bluetooth **LE only**. Classic Bluetooth SPP adapters are
  not supported and would need a different transport plus a native module.

## 7. Constraints

- MIT licence: keep the upstream copyright notice in `LICENSE`.
- Everything must stay offline; no accounts, no telemetry.
- The phone is a Pixel 9a (arm64), Android, and is driven over `adb`.
