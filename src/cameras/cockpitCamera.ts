import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';

/** Œil du conducteur, côté gauche. */
export const COCKPIT_EYE_LATERAL = 0.37;
export const COCKPIT_EYE_FORWARD = 2.1;
export const COCKPIT_EYE_HEIGHT = 1.15;
export const COCKPIT_FOV = 60;
export const COCKPIT_LOOK_DOWN = (4 * Math.PI) / 180;
/** Volant 38 cm de diamètre, 55 cm devant les yeux et 25 cm plus bas. */
export const COCKPIT_WHEEL_RADIUS = 0.19;
export const COCKPIT_WHEEL_TILT = (22 * Math.PI) / 180;
export const COCKPIT_WHEEL_FORWARD = COCKPIT_EYE_FORWARD + 0.55;
export const COCKPIT_WHEEL_HEIGHT = COCKPIT_EYE_HEIGHT - 0.25;
const LOOK_FORWARD = 12;

export function cockpitWheelDistance(): number {
  return Math.hypot(COCKPIT_WHEEL_FORWARD - COCKPIT_EYE_FORWARD, COCKPIT_EYE_HEIGHT - COCKPIT_WHEEL_HEIGHT);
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
