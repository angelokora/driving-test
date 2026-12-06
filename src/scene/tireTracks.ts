import * as THREE from 'three';
import { DEFAULTS } from '../config/defaults';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';
import { WHEEL_LATERAL } from './car';

const SPACING = 0.2;
const CAPACITY = 2000;
const Y = 0.03;

const WHEELS = [
  { lateral: WHEEL_LATERAL, forward: DEFAULTS.vehicle.wheelbase, front: true },
  { lateral: -WHEEL_LATERAL, forward: DEFAULTS.vehicle.wheelbase, front: true },
  { lateral: WHEEL_LATERAL, forward: 0, front: false },
  { lateral: -WHEEL_LATERAL, forward: 0, front: false },
] as const;

interface WheelTrack {
  positions: Float32Array;
  geometry: THREE.BufferGeometry;
  segments: number;
  previous: { x: number; z: number } | null;
}

export interface TireTracks {
  object: THREE.Group;
  update(pose: VehiclePose, distance: number, visible: boolean): void;
  clear(): void;
}

/** Quatre lignes au sol. Le buffer est fixe : rien n'est alloué pendant la conduite. */
export function createTireTracks(): TireTracks {
  const frontMaterial = new THREE.LineBasicMaterial({ color: 0xffb020 });
  const rearMaterial = new THREE.LineBasicMaterial({ color: 0x4da3ff });
  const object = new THREE.Group();
  const wheels: WheelTrack[] = WHEELS.map((wheel) => {
    const positions = new Float32Array(CAPACITY * 2 * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setDrawRange(0, 0);
    const line = new THREE.LineSegments(geometry, wheel.front ? frontMaterial : rearMaterial);
    object.add(line);
    return { positions, geometry, segments: 0, previous: null };
  });
  let lastDistance: number | null = null;

  const write = (track: WheelTrack, vertex: number, point: { x: number; z: number }) => {
    track.positions[vertex * 3] = point.x;
    track.positions[vertex * 3 + 1] = Y;
    track.positions[vertex * 3 + 2] = point.z;
  };

  return {
    object,
    update(pose, distance, visible) {
      object.visible = visible;
      if (!visible) {
        for (const track of wheels) track.previous = null;
        lastDistance = distance;
        return;
      }
      const anchored = wheels[0]?.previous != null;
      const moved = lastDistance === null ? SPACING : Math.abs(distance - lastDistance);
      if (anchored && moved + 1e-6 < SPACING) return;
      lastDistance = distance;
      for (const [index, wheel] of WHEELS.entries()) {
        const track = wheels[index];
        if (!track) continue;
        const point = bodyPoint(pose, wheel.lateral, wheel.forward);
        const previous = track.previous;
        if (previous) {
          if (track.segments === CAPACITY) {
            track.positions.copyWithin(0, 6);
            track.segments -= 1;
          }
          write(track, track.segments * 2, previous);
          write(track, track.segments * 2 + 1, point);
          track.segments += 1;
          track.geometry.setDrawRange(0, track.segments * 2);
          const attribute = track.geometry.getAttribute('position');
          attribute.needsUpdate = true;
        }
        track.previous = point;
      }
    },
    clear() {
      lastDistance = null;
      for (const track of wheels) {
        track.segments = 0;
        track.previous = null;
        track.geometry.setDrawRange(0, 0);
      }
    },
  };
}
