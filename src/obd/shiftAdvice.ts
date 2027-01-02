/**
 * Gear advice from the learned ratios.
 *
 * No PID reports the gear, so everything here comes from engine speed and road
 * speed (see gear.ts). Ratios are rpm per km/h, highest (lowest gear) first.
 */

/** Same matching rule as gear.ts — kept local so node's test runner can load
 *  this file without a bundler resolving the extensionless import. */
const SAME_GEAR_TOLERANCE = 0.09;

function currentGear(ratios: number[], speedKmh: number, rpm: number): number | null {
  if (speedKmh < 15 || rpm < 900 || ratios.length === 0) return null;
  const ratio = rpm / speedKmh;
  let best = -1;
  let bestError = Infinity;
  ratios.forEach((known, index) => {
    const error = Math.abs(known - ratio) / known;
    if (error < bestError) {
      bestError = error;
      best = index;
    }
  });
  return best >= 0 && bestError <= SAME_GEAR_TOLERANCE ? best + 1 : null;
}

export type ShiftAdvice = {
  current: number | null;
  /** Tallest gear that still clears the eco floor. */
  eco: number | null;
  /** Shortest gear that still stays under the rev ceiling. */
  perf: number | null;
  /** 'up' when the driver is below the eco gear, 'down' when above the perf gear. */
  shift: 'up' | 'down' | null;
};

export const ECO_FLOOR_RPM = 1600;
export const PERF_CEILING_RPM = 6000;
/** Under load the engine should not be lugged, so the floor moves up. */
export const ECO_FLOOR_LOADED_RPM = 2000;
export const ECO_LOADED_LOAD = 50;
export const ECO_LOADED_THROTTLE = 40;
/** Below this the engine is still cold and eco advice is suppressed. */
export const COLD_COOLANT_C = 60;

export function rpmAt(speedKmh: number, rpmPerKmh: number): number {
  return speedKmh * rpmPerKmh;
}

export function ecoGear(speedKmh: number, ratios: number[], floor: number): number | null {
  if (ratios.length === 0 || speedKmh <= 0) return null;
  let best: number | null = null;
  ratios.forEach((ratio, index) => {
    if (rpmAt(speedKmh, ratio) >= floor) best = index + 1;
  });
  return best;
}

export function perfGear(
  speedKmh: number,
  ratios: number[],
  ceiling: number
): number | null {
  if (ratios.length === 0 || speedKmh <= 0) return null;
  for (let index = 0; index < ratios.length; index += 1) {
    if (rpmAt(speedKmh, ratios[index]) <= ceiling) return index + 1;
  }
  return ratios.length;
}

export function advise(input: {
  speedKmh: number;
  rpm: number;
  ratios: number[];
  load?: number | null;
  throttle?: number | null;
  coolant?: number | null;
  ecoFloor?: number;
  perfCeiling?: number;
}): ShiftAdvice {
  const { speedKmh, rpm, ratios } = input;
  const current = currentGear(ratios, speedKmh, rpm);

  if (ratios.length === 0 || speedKmh < 15) {
    return { current, eco: null, perf: null, shift: null };
  }

  let floor = input.ecoFloor ?? ECO_FLOOR_RPM;
  if ((input.load ?? 0) > ECO_LOADED_LOAD || (input.throttle ?? 0) > ECO_LOADED_THROTTLE) {
    floor = Math.max(floor, ECO_FLOOR_LOADED_RPM);
  }
  const cold = input.coolant != null && input.coolant < COLD_COOLANT_C;

  const eco = cold ? null : ecoGear(speedKmh, ratios, floor);
  const perf = perfGear(speedKmh, ratios, input.perfCeiling ?? PERF_CEILING_RPM);

  let shift: ShiftAdvice['shift'] = null;
  if (current != null && eco != null) {
    if (current < eco) shift = 'up';
    else if (perf != null && current > perf) shift = 'down';
  }

  return { current, eco, perf, shift };
}
