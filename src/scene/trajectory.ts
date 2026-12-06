import * as THREE from 'three';
import { DEFAULTS } from '../config/defaults';
import { PATH_DISTANCE, PATH_STEP, pathSampleCount, predictPath, type PathSample } from '../sim/predict';
import { bodyPoint, type VehicleState } from '../sim/vehicle';
import { WHEEL_LATERAL } from './car';
import { polylineToRibbon, ribbonIndexCount, ribbonVertexCount, type RibbonPoint } from './ribbon';

const FADE_LENGTH = 3;
const EDGE_WIDTH = 0.12;
const BAND_Y = 0.05;
const EDGE_Y = 0.06;

export interface Trajectory {
  object: THREE.Group;
  update(state: VehicleState, roadWheelAngle: number, visible: boolean): void;
}

interface RibbonMesh {
  mesh: THREE.Mesh;
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  y: number;
}

/** Bande de la voie avant, avec deux bords plus opaques. Buffers alloués une fois. */
export function createTrajectory(): Trajectory {
  const count = pathSampleCount();
  const samples: PathSample[] = Array.from({ length: count }, () => ({ x: 0, z: 0, heading: 0 }));
  const center = points(count);
  const left = points(count);
  const right = points(count);
  const band = createRibbonMesh(count, 0xffb020, 0.35, BAND_Y, -1);
  const leftEdge = createRibbonMesh(count, 0xffb020, 0.9, EDGE_Y, -2);
  const rightEdge = createRibbonMesh(count, 0xffb020, 0.9, EDGE_Y, -2);
  const object = new THREE.Group();
  object.add(band.mesh, leftEdge.mesh, rightEdge.mesh);

  return {
    object,
    update(state, roadWheelAngle, visible) {
      object.visible = visible;
      if (!visible) return;
      predictPath(state, roadWheelAngle, PATH_DISTANCE, PATH_STEP, samples);
      const wheelbase = DEFAULTS.vehicle.wheelbase;
      for (let i = 0; i < count; i++) {
        const sample = samples[i];
        const centerPoint = center[i];
        const leftPoint = left[i];
        const rightPoint = right[i];
        if (!sample || !centerPoint || !leftPoint || !rightPoint) continue;
        const middle = bodyPoint(sample, 0, wheelbase);
        const frontLeft = bodyPoint(sample, WHEEL_LATERAL, wheelbase);
        const frontRight = bodyPoint(sample, -WHEEL_LATERAL, wheelbase);
        centerPoint.x = middle.x;
        centerPoint.z = middle.z;
        leftPoint.x = frontLeft.x;
        leftPoint.z = frontLeft.z;
        rightPoint.x = frontRight.x;
        rightPoint.z = frontRight.z;
      }
      writeRibbon(band, center, count, WHEEL_LATERAL * 2);
      writeRibbon(leftEdge, left, count, EDGE_WIDTH);
      writeRibbon(rightEdge, right, count, EDGE_WIDTH);
      const step = PATH_DISTANCE / (count - 1);
      for (const ribbon of [band, leftEdge, rightEdge]) {
        for (let i = 0; i < count; i++) {
          const remaining = PATH_DISTANCE - i * step;
          const fade = remaining >= FADE_LENGTH ? 1 : Math.max(remaining, 0) / FADE_LENGTH;
          const vertex = i * 2;
          writeAlpha(ribbon.colors, vertex, fade);
          writeAlpha(ribbon.colors, vertex + 1, fade);
        }
        const color = ribbon.mesh.geometry.getAttribute('color');
        color.needsUpdate = true;
      }
    },
  };
}

function points(count: number): RibbonPoint[] {
  return Array.from({ length: count }, () => ({ x: 0, z: 0 }));
}

function createRibbonMesh(maxPoints: number, color: number, opacity: number, y: number, polygonOffset: number): RibbonMesh {
  const positions = new Float32Array(ribbonVertexCount(maxPoints) * 3);
  const colors = new Float32Array(ribbonVertexCount(maxPoints) * 4);
  const indices = new Uint32Array(ribbonIndexCount(maxPoints));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setDrawRange(0, 0);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    vertexColors: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: polygonOffset,
    polygonOffsetUnits: polygonOffset,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, positions, colors, indices, y };
}

function writeRibbon(ribbon: RibbonMesh, path: RibbonPoint[], count: number, width: number): void {
  const filled = polylineToRibbon(path, width, ribbon.positions, ribbon.indices, ribbon.y, count);
  ribbon.mesh.geometry.setDrawRange(0, filled.indexCount);
  const position = ribbon.mesh.geometry.getAttribute('position');
  position.needsUpdate = true;
  const index = ribbon.mesh.geometry.getIndex();
  if (index) index.needsUpdate = true;
}

function writeAlpha(colors: Float32Array, vertex: number, alpha: number): void {
  const offset = vertex * 4;
  colors[offset] = 1;
  colors[offset + 1] = 1;
  colors[offset + 2] = 1;
  colors[offset + 3] = alpha;
}
