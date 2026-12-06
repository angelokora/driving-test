import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';
import { COCKPIT_LOOK_DOWN, COCKPIT_ROOF_FORWARD } from './cockpitCamera';

/** Rétroviseur intérieur : milieu du pare-brise, 1,3 m de haut. */
export const MIRROR_HEIGHT = 1.3;
export const MIRROR_WIDTH = 480;
export const MIRROR_HEIGHT_PX = 160;
export const MIRROR_ASPECT = MIRROR_WIDTH / MIRROR_HEIGHT_PX;
/** Champ horizontal d'environ 50°. */
export const MIRROR_HFOV_DEGREES = 50;
const LOOK_BACK = 8;

export interface MirrorView {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Champ vertical en degrés, pour une PerspectiveCamera. */
  fov: number;
}

/** Champ vertical qui donne 50° d'horizontal à l'aspect du rétroviseur. */
export function mirrorVerticalFov(aspect = MIRROR_ASPECT): number {
  const halfHorizontal = ((MIRROR_HFOV_DEGREES * Math.PI) / 180) / 2;
  return (2 * Math.atan(Math.tan(halfHorizontal) / aspect) * 180) / Math.PI;
}

/**
 * Pose du rétroviseur. Regard opposé au vecteur avant, légèrement vers le bas.
 * Ne modifie pas la pose véhicule.
 */
export function rearMirrorView(pose: VehiclePose): MirrorView {
  const eye = bodyPoint(pose, 0, COCKPIT_ROOF_FORWARD);
  const back = bodyPoint(pose, 0, COCKPIT_ROOF_FORWARD - LOOK_BACK);
  return {
    x: eye.x,
    y: MIRROR_HEIGHT,
    z: eye.z,
    lookX: back.x,
    lookY: MIRROR_HEIGHT - Math.tan(COCKPIT_LOOK_DOWN) * LOOK_BACK,
    lookZ: back.z,
    fov: mirrorVerticalFov(),
  };
}

export function placeRearMirror(camera: THREE.PerspectiveCamera, pose: VehiclePose): void {
  const view = rearMirrorView(pose);
  camera.up.set(0, 1, 0);
  camera.position.set(view.x, view.y, view.z);
  camera.lookAt(view.lookX, view.lookY, view.lookZ);
  if (camera.fov !== view.fov || camera.aspect !== MIRROR_ASPECT) {
    camera.fov = view.fov;
    camera.aspect = MIRROR_ASPECT;
    camera.updateProjectionMatrix();
  }
}
