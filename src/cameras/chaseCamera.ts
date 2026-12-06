import type * as THREE from 'three';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';

export const CHASE_DISTANCE = 6;
export const CHASE_HEIGHT = 2.5;
const LOOK_AHEAD = 4;
const SMOOTHING = 6;

export interface ChaseState {
  x: number;
  y: number;
  z: number;
  ready: boolean;
}

export function createChaseState(): ChaseState {
  return { x: 0, y: CHASE_HEIGHT, z: 0, ready: false };
}

export function chaseDesired(pose: VehiclePose): { x: number; y: number; z: number } {
  return {
    x: pose.x - Math.sin(pose.heading) * CHASE_DISTANCE,
    y: CHASE_HEIGHT,
    z: pose.z - Math.cos(pose.heading) * CHASE_DISTANCE,
  };
}

export function placeChase(camera: THREE.PerspectiveCamera, pose: VehiclePose, dt: number, state: ChaseState): void {
  const desired = chaseDesired(pose);
  if (!state.ready) {
    state.x = desired.x;
    state.y = desired.y;
    state.z = desired.z;
    state.ready = true;
  } else {
    const blend = 1 - Math.exp(-SMOOTHING * Math.max(dt, 0));
    state.x += (desired.x - state.x) * blend;
    state.y += (desired.y - state.y) * blend;
    state.z += (desired.z - state.z) * blend;
  }
  camera.up.set(0, 1, 0);
  camera.position.set(state.x, state.y, state.z);
  const look = bodyPoint(pose, 0, LOOK_AHEAD);
  camera.lookAt(look.x, 0.8, look.z);
}
