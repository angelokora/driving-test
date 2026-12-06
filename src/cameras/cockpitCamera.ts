import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';

/** Place du conducteur : à gauche, à hauteur des yeux. */
export function placeCockpit(camera: THREE.PerspectiveCamera, pose: VehiclePose): void {
  const eye = bodyPoint(pose, 0.38, 1.05);
  const look = bodyPoint(pose, 0.1, 8);
  camera.up.set(0, 1, 0);
  camera.position.set(eye.x, 1.15, eye.z);
  camera.lookAt(look.x, 0.55, look.z);
}
