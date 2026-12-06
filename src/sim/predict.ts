import { DEFAULTS } from '../config/defaults';
import { integrateBicycle, type VehicleState } from './vehicle';

/** Longueur et pas de la trajectoire prévue, en mètres. */
export const PATH_DISTANCE = 15;
export const PATH_STEP = 0.25;

export interface PathSample {
  x: number;
  z: number;
  heading: number;
}

export interface PathState {
  x: number;
  z: number;
  heading: number;
  gear?: 'forward' | 'reverse';
}

/** Nombre de points, départ compris. */
export function pathSampleCount(distance = PATH_DISTANCE, step = PATH_STEP): number {
  return Math.round(distance / step) + 1;
}

/**
 * Intègre le modèle bicyclette sur `distance` mètres, à angle constant.
 * À l'arrêt, le sens est celui de la marche engagée (avant par défaut).
 * `out` est rempli sur place quand il est fourni.
 */
export function predictPath(
  state: PathState,
  roadWheelAngle: number,
  distance = PATH_DISTANCE,
  step = PATH_STEP,
  out?: PathSample[],
): PathSample[] {
  const count = pathSampleCount(distance, step);
  const samples = out ?? Array.from({ length: count }, () => ({ x: 0, z: 0, heading: 0 }));
  const reverse = state.gear === 'reverse';
  const dt = distance / (count - 1);
  let current: VehicleState = {
    x: state.x,
    z: state.z,
    heading: state.heading,
    speed: reverse ? -1 : 1,
    gear: reverse ? 'reverse' : 'forward',
    holdMs: 0,
  };
  for (let i = 0; i < count; i++) {
    const sample = samples[i] ?? { x: 0, z: 0, heading: 0 };
    sample.x = current.x;
    sample.z = current.z;
    sample.heading = current.heading;
    samples[i] = sample;
    if (i < count - 1) {
      current = integrateBicycle(current, roadWheelAngle, dt, DEFAULTS.vehicle.wheelbase);
    }
  }
  return samples;
}
