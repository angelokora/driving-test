import * as THREE from 'three';
import { DEFAULTS } from '../config/defaults';
import { PATH_DISTANCE, PATH_STEP, pathSampleCount, predictPath, type PathSample } from '../sim/predict';
import { bodyPoint, type VehicleState } from '../sim/vehicle';
import { WHEEL_LATERAL } from './car';

const Y = 0.05;

export interface Trajectory {
  object: THREE.Group;
  update(state: VehicleState, roadWheelAngle: number, visible: boolean): void;
}

/** Deux lignes au sol, une par roue avant. Le buffer est alloué une fois. */
export function createTrajectory(): Trajectory {
  const count = pathSampleCount();
  const samples: PathSample[] = Array.from({ length: count }, () => ({ x: 0, z: 0, heading: 0 }));
  const left = new Float32Array(count * 3);
  const right = new Float32Array(count * 3);
  const material = new THREE.LineBasicMaterial({ color: 0xffb020 });
  const leftGeometry = lineGeometry(left);
  const rightGeometry = lineGeometry(right);
  const object = new THREE.Group();
  object.add(new THREE.Line(leftGeometry, material), new THREE.Line(rightGeometry, material));

  return {
    object,
    update(state, roadWheelAngle, visible) {
      object.visible = visible;
      if (!visible) return;
      predictPath(state, roadWheelAngle, PATH_DISTANCE, PATH_STEP, samples);
      const wheelbase = DEFAULTS.vehicle.wheelbase;
      for (let i = 0; i < count; i++) {
        const sample = samples[i];
        if (!sample) continue;
        const frontLeft = bodyPoint(sample, WHEEL_LATERAL, wheelbase);
        const frontRight = bodyPoint(sample, -WHEEL_LATERAL, wheelbase);
        writePoint(left, i, frontLeft);
        writePoint(right, i, frontRight);
      }
      const leftPosition = leftGeometry.getAttribute('position');
      const rightPosition = rightGeometry.getAttribute('position');
      leftPosition.needsUpdate = true;
      rightPosition.needsUpdate = true;
    },
  };
}

function lineGeometry(positions: Float32Array): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

function writePoint(positions: Float32Array, index: number, point: { x: number; z: number }): void {
  positions[index * 3] = point.x;
  positions[index * 3 + 1] = Y;
  positions[index * 3 + 2] = point.z;
}
