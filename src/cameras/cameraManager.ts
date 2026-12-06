import type * as THREE from 'three';
import { placeChase, createChaseState, type ChaseState } from './chaseCamera';
import { placeCockpit } from './cockpitCamera';
import { clampTopHeight, placeTop, TOP_HEIGHT_DEFAULT } from './topCamera';
import type { TopOrientation, ViewId } from './views';
import type { VehiclePose } from '../sim/vehicle';

export interface CameraManager {
  topHeight: number;
  update(pose: VehiclePose, dt: number, view: ViewId, orientation: TopOrientation): void;
  zoom(delta: number): void;
  resetChase(): void;
}

export function createCameraManager(camera: THREE.PerspectiveCamera): CameraManager {
  const chase: ChaseState = createChaseState();
  let topHeight = TOP_HEIGHT_DEFAULT;
  return {
    get topHeight() {
      return topHeight;
    },
    update(pose, dt, view, orientation) {
      if (view === 'top') placeTop(camera, pose, topHeight, orientation);
      else if (view === 'cockpit') placeCockpit(camera, pose);
      else placeChase(camera, pose, dt, chase);
    },
    zoom(delta) {
      topHeight = clampTopHeight(topHeight * (delta > 0 ? 1.08 : 0.92));
    },
    resetChase() {
      chase.ready = false;
    },
  };
}
