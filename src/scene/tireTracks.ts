import * as THREE from 'three';
import { DEFAULTS } from '../config/defaults';
import { isOnTrack } from '../sim/track';
import { bodyPoint, type VehiclePose } from '../sim/vehicle';
import { WHEEL_LATERAL } from './car';
import { polylineToRibbon, ribbonIndexCount, ribbonVertexCount, type RibbonPoint } from './ribbon';

const SPACING = 0.2;
const CAPACITY = 2000;
const WIDTH = 0.18;
const Y = 0.035;

const WHEELS = [
  { lateral: WHEEL_LATERAL, forward: DEFAULTS.vehicle.wheelbase, front: true },
  { lateral: -WHEEL_LATERAL, forward: DEFAULTS.vehicle.wheelbase, front: true },
  { lateral: WHEEL_LATERAL, forward: 0, front: false },
  { lateral: -WHEEL_LATERAL, forward: 0, front: false },
] as const;

const FRONT_ROAD = [0.78, 0.74, 0.66] as const;
const FRONT_GRASS = [0.14, 0.1, 0.07] as const;
const REAR_ROAD = [0.64, 0.72, 0.8] as const;
const REAR_GRASS = [0.08, 0.11, 0.16] as const;

interface Stroke {
  start: number;
  count: number;
}

interface WheelTrack {
  points: RibbonPoint[];
  pointCount: number;
  strokes: Stroke[];
  active: Stroke | null;
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  geometry: THREE.BufferGeometry;
  front: boolean;
}

export interface TireTracks {
  object: THREE.Group;
  update(pose: VehiclePose, distance: number, visible: boolean): void;
  clear(): void;
}

/** Quatre rubans au sol. Le buffer est fixe : rien n'est alloué pendant la conduite. */
export function createTireTracks(): TireTracks {
  const object = new THREE.Group();
  const wheels = WHEELS.map((wheel) => createWheel(object, wheel.front));
  let lastDistance: number | null = null;

  return {
    object,
    update(pose, distance, visible) {
      object.visible = visible;
      if (!visible) {
        for (const track of wheels) track.active = null;
        lastDistance = distance;
        return;
      }
      const recording = wheels[0]?.active != null;
      const moved = lastDistance === null ? SPACING : Math.abs(distance - lastDistance);
      if (recording && moved + 1e-6 < SPACING) return;
      lastDistance = distance;
      for (const [index, wheel] of WHEELS.entries()) {
        const track = wheels[index];
        if (!track) continue;
        const point = bodyPoint(pose, wheel.lateral, wheel.forward);
        pushPoint(track, point.x, point.z);
        rebuild(track);
      }
    },
    clear() {
      lastDistance = null;
      for (const track of wheels) {
        track.pointCount = 0;
        track.strokes.length = 0;
        track.active = null;
        track.geometry.setDrawRange(0, 0);
      }
    },
  };
}

function createWheel(parent: THREE.Group, front: boolean): WheelTrack {
  const positions = new Float32Array(ribbonVertexCount(CAPACITY) * 3);
  const colors = new Float32Array(ribbonVertexCount(CAPACITY) * 3);
  const indices = new Uint32Array(ribbonIndexCount(CAPACITY));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setDrawRange(0, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return {
    points: Array.from({ length: CAPACITY }, () => ({ x: 0, z: 0 })),
    pointCount: 0,
    strokes: [],
    active: null,
    positions,
    colors,
    indices,
    geometry,
    front,
  };
}

function pushPoint(track: WheelTrack, x: number, z: number): void {
  if (track.pointCount === CAPACITY) dropOldest(track);
  const point = track.points[track.pointCount];
  if (!point) return;
  point.x = x;
  point.z = z;
  track.pointCount += 1;
  if (!track.active) {
    track.active = { start: track.pointCount - 1, count: 1 };
    track.strokes.push(track.active);
  } else {
    track.active.count += 1;
  }
}

function dropOldest(track: WheelTrack): void {
  for (let i = 1; i < track.pointCount; i++) {
    const destination = track.points[i - 1];
    const source = track.points[i];
    if (!destination || !source) continue;
    destination.x = source.x;
    destination.z = source.z;
  }
  track.pointCount -= 1;
  for (const stroke of track.strokes) stroke.start -= 1;
  while (track.strokes[0] && track.strokes[0].start < 0) {
    const stroke = track.strokes[0];
    stroke.start = 0;
    stroke.count -= 1;
    if (stroke.count <= 0) {
      track.strokes.shift();
      if (track.active === stroke) track.active = null;
    }
  }
}

function rebuild(track: WheelTrack): void {
  let vertexOffset = 0;
  let indexOffset = 0;
  for (const stroke of track.strokes) {
    if (stroke.count < 2) continue;
    const filled = polylineToRibbon(
      track.points,
      WIDTH,
      track.positions,
      track.indices,
      Y,
      stroke.count,
      stroke.start,
      vertexOffset,
      indexOffset,
    );
    paint(track, stroke, vertexOffset);
    vertexOffset += filled.vertices;
    indexOffset += filled.indexCount;
  }
  track.geometry.setDrawRange(0, indexOffset);
  const position = track.geometry.getAttribute('position');
  const color = track.geometry.getAttribute('color');
  position.needsUpdate = true;
  color.needsUpdate = true;
  const index = track.geometry.getIndex();
  if (index) index.needsUpdate = true;
}

function paint(track: WheelTrack, stroke: Stroke, vertexOffset: number): void {
  for (let i = 0; i < stroke.count; i++) {
    const point = track.points[stroke.start + i];
    if (!point) continue;
    const onRoad = isOnTrack(point.x, point.z);
    const color = track.front ? (onRoad ? FRONT_ROAD : FRONT_GRASS) : onRoad ? REAR_ROAD : REAR_GRASS;
    writeColor(track.colors, vertexOffset + i * 2, color);
    writeColor(track.colors, vertexOffset + i * 2 + 1, color);
  }
}

function writeColor(colors: Float32Array, vertex: number, color: readonly [number, number, number]): void {
  colors[vertex * 3] = color[0];
  colors[vertex * 3 + 1] = color[1];
  colors[vertex * 3 + 2] = color[2];
}
