import type * as THREE from 'three';
import type { TopOrientation } from './views';
import type { VehiclePose } from '../sim/vehicle';

export const TOP_HEIGHT_MIN = 10;
export const TOP_HEIGHT_MAX = 60;
export const TOP_HEIGHT_DEFAULT = 25;

export function clampTopHeight(height: number): number {
  return Math.min(TOP_HEIGHT_MAX, Math.max(TOP_HEIGHT_MIN, height));
}

export function placeTop(
  camera: THREE.PerspectiveCamera,
  pose: VehiclePose,
  height: number,
  orientation: TopOrientation,
): void {
  camera.position.set(pose.x, clampTopHeight(height), pose.z);
  if (orientation === 'car') {
    camera.up.set(Math.sin(pose.heading), 0, Math.cos(pose.heading));
  } else {
    camera.up.set(0, 0, 1);
  }
  camera.lookAt(pose.x, 0, pose.z);
}
