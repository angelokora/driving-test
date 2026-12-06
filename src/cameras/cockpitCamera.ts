import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';

/** Œil du conducteur, côté gauche. */
export const COCKPIT_EYE_LATERAL = 0.36;
export const COCKPIT_EYE_FORWARD = 1.15;
export const COCKPIT_EYE_HEIGHT = 1.2;
/** Volant 38 cm de diamètre, 55 cm devant les yeux, un peu plus bas. */
export const COCKPIT_WHEEL_RADIUS = 0.19;
export const COCKPIT_WHEEL_FORWARD = 1.7;
export const COCKPIT_WHEEL_HEIGHT = 1.12;
const LOOK_FORWARD = 8;
const LOOK_HEIGHT = 0.75;

export function cockpitWheelDistance(): number {
  return Math.hypot(COCKPIT_WHEEL_FORWARD - COCKPIT_EYE_FORWARD, COCKPIT_EYE_HEIGHT - COCKPIT_WHEEL_HEIGHT);
}

/** Place du conducteur : à gauche, à hauteur des yeux, regard vers la route. */
export function placeCockpit(camera: THREE.PerspectiveCamera, pose: VehiclePose): void {
  const eye = bodyPoint(pose, COCKPIT_EYE_LATERAL, COCKPIT_EYE_FORWARD);
  const look = bodyPoint(pose, COCKPIT_EYE_LATERAL, COCKPIT_EYE_FORWARD + LOOK_FORWARD);
  camera.up.set(0, 1, 0);
  camera.position.set(eye.x, COCKPIT_EYE_HEIGHT, eye.z);
  camera.lookAt(look.x, LOOK_HEIGHT, look.z);
}
