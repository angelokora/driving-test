import type * as THREE from 'three';
import { placeChase, createChaseState, type ChaseState } from './chaseCamera';
import { placeCockpit } from './cockpitCamera';
import { clampTopHeight, placeTop, TOP_HEIGHT_DEFAULT } from './topCamera';
import type { TopOrientation, ViewId } from './views';
import type { VehiclePose } from '../sim/vehicle';

export interface CameraManager {
  topHeight: number;
  /** Dernière vue demandée à `update`. */
  readonly view: ViewId;
  update(pose: VehiclePose, dt: number, view: ViewId, orientation: TopOrientation): void;
  zoom(delta: number): void;
  resetChase(): void;
}

export function createCameraManager(camera: THREE.PerspectiveCamera): CameraManager {
  const chase: ChaseState = createChaseState();
  let topHeight = TOP_HEIGHT_DEFAULT;
  let view: ViewId = 'chase';
  const baseFov = camera.fov;
  return {
    get topHeight() {
      return topHeight;
    },
    get view() {
      return view;
    },
    update(pose, dt, next, orientation) {
      view = next;
      if (next === 'top') placeTop(camera, pose, topHeight, orientation);
      else if (next === 'cockpit') placeCockpit(camera, pose);
      else placeChase(camera, pose, dt, chase);
      if (next !== 'cockpit' && camera.fov !== baseFov) {
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
      }
    },
    zoom(delta) {
      topHeight = clampTopHeight(topHeight * (delta > 0 ? 1.08 : 0.92));
    },
    resetChase() {
      chase.ready = false;
    },
  };
}
