import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';

/**
 * Œil du conducteur, calé sur la Kiri 86.
 * Coussin vers 0,45 m, yeux 0,60 m au-dessus, juste derrière le volant (centre vers 1,54 m).
 */
export const COCKPIT_EYE_LATERAL = 0.34;
export const COCKPIT_EYE_FORWARD = 1.14;
export const COCKPIT_EYE_HEIGHT = 1.05;
export const COCKPIT_FOV = 60;
export const COCKPIT_LOOK_DOWN = (4 * Math.PI) / 180;
/** Volant du modèle, environ 34 cm, 40 cm devant les yeux et 25,5 cm plus bas. */
export const COCKPIT_WHEEL_RADIUS = 0.17;
export const COCKPIT_WHEEL_TILT = (22 * Math.PI) / 180;
export const COCKPIT_WHEEL_AHEAD = 0.4;
export const COCKPIT_WHEEL_DROP = 0.255;
export const COCKPIT_WHEEL_FORWARD = COCKPIT_EYE_FORWARD + COCKPIT_WHEEL_AHEAD;
export const COCKPIT_WHEEL_HEIGHT = COCKPIT_EYE_HEIGHT - COCKPIT_WHEEL_DROP;
/** Dessus de planche à 88 cm du sol, 27 cm sous les yeux. */
export const COCKPIT_DASH_DROP = 0.27;
export const COCKPIT_DASH_TOP = COCKPIT_EYE_HEIGHT - COCKPIT_DASH_DROP;
export const COCKPIT_DASH_DEPTH = 0.22;
export const COCKPIT_DASH_THICKNESS = 0.12;
/** Montants de 7 cm, inclinés de 55° vers l'arrière. */
export const COCKPIT_PILLAR_THICKNESS = 0.07;
export const COCKPIT_PILLAR_RAKE = (55 * Math.PI) / 180;
/** Bord de toit du modèle, à 1,34 m. Le rétroviseur vise le haut du pare-brise. */
export const COCKPIT_ROOF_HEIGHT = 1.34;
export const COCKPIT_ROOF_AHEAD = 0.86;
export const COCKPIT_ROOF_FORWARD = COCKPIT_EYE_FORWARD + COCKPIT_ROOF_AHEAD;
export const COCKPIT_ROOF_THICKNESS = 0.04;
const LOOK_FORWARD = 12;

export function cockpitWheelDistance(): number {
  return Math.hypot(COCKPIT_WHEEL_AHEAD, COCKPIT_WHEEL_DROP);
}

/** Haut de la jante après l'inclinaison du volant vers le conducteur. */
export function wheelRimTop(): number {
  return COCKPIT_WHEEL_HEIGHT + COCKPIT_WHEEL_RADIUS * Math.cos(COCKPIT_WHEEL_TILT);
}

export interface CockpitShell {
  dashTop: number;
  dashFront: number;
  dashCenterY: number;
  dashCenterZ: number;
  roofForward: number;
  roofHeight: number;
  pillarLength: number;
  pillarCenterY: number;
  pillarCenterZ: number;
}

/** Planche, montants et toit déduits des yeux et du volant. */
export function cockpitShell(): CockpitShell {
  const rise = COCKPIT_ROOF_HEIGHT - COCKPIT_DASH_TOP;
  const dashFront = COCKPIT_ROOF_FORWARD + Math.tan(COCKPIT_PILLAR_RAKE) * rise;
  return {
    dashTop: COCKPIT_DASH_TOP,
    dashFront,
    dashCenterY: COCKPIT_DASH_TOP - COCKPIT_DASH_THICKNESS / 2,
    dashCenterZ: dashFront - COCKPIT_DASH_DEPTH / 2,
    roofForward: COCKPIT_ROOF_FORWARD,
    roofHeight: COCKPIT_ROOF_HEIGHT,
    pillarLength: rise / Math.cos(COCKPIT_PILLAR_RAKE),
    pillarCenterY: (COCKPIT_ROOF_HEIGHT + COCKPIT_DASH_TOP) / 2,
    pillarCenterZ: COCKPIT_ROOF_FORWARD + (Math.tan(COCKPIT_PILLAR_RAKE) * rise) / 2,
  };
}

/** Place du conducteur : à gauche, à hauteur des yeux, regard vers la route. */
export function placeCockpit(camera: THREE.PerspectiveCamera, pose: VehiclePose): void {
  const eye = bodyPoint(pose, COCKPIT_EYE_LATERAL, COCKPIT_EYE_FORWARD);
  const look = bodyPoint(pose, COCKPIT_EYE_LATERAL, COCKPIT_EYE_FORWARD + LOOK_FORWARD);
  camera.up.set(0, 1, 0);
  camera.position.set(eye.x, COCKPIT_EYE_HEIGHT, eye.z);
  camera.lookAt(look.x, COCKPIT_EYE_HEIGHT - Math.tan(COCKPIT_LOOK_DOWN) * LOOK_FORWARD, look.z);
  if (camera.fov !== COCKPIT_FOV) {
    camera.fov = COCKPIT_FOV;
    camera.updateProjectionMatrix();
  }
}
