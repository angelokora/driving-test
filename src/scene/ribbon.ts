/** Polyligne au sol transformée en ruban de triangles. Sans Three.js. */

export interface RibbonPoint {
  x: number;
  z: number;
}

export interface RibbonFill {
  vertices: number;
  indexCount: number;
}

const MAX_MITER = 2;

export function ribbonVertexCount(pointCount: number): number {
  return pointCount < 2 ? 0 : pointCount * 2;
}

export function ribbonIndexCount(pointCount: number): number {
  return pointCount < 2 ? 0 : (pointCount - 1) * 6;
}

/**
 * Écrit le ruban dans les buffers fournis.
 * `count` points à partir de `start`. Les sommets commencent à `vertexOffset`,
 * les indices à `indexOffset` et référencent ces sommets.
 */
export function polylineToRibbon(
  points: readonly RibbonPoint[],
  width: number,
  positions: Float32Array,
  indices: Uint32Array,
  y = 0,
  count = points.length,
  start = 0,
  vertexOffset = 0,
  indexOffset = 0,
): RibbonFill {
  if (count < 2 || width <= 0) return { vertices: 0, indexCount: 0 };
  const half = width / 2;
  for (let i = 0; i < count; i++) {
    const point = points[start + i];
    if (!point) continue;
    const offset = jointOffset(points, start, count, i, half);
    const vertex = vertexOffset + i * 2;
    writeVertex(positions, vertex, point.x + offset.x, y, point.z + offset.z);
    writeVertex(positions, vertex + 1, point.x - offset.x, y, point.z - offset.z);
  }
  for (let i = 0; i < count - 1; i++) {
    const a = vertexOffset + i * 2;
    const slot = indexOffset + i * 6;
    indices[slot] = a;
    indices[slot + 1] = a + 2;
    indices[slot + 2] = a + 1;
    indices[slot + 3] = a + 1;
    indices[slot + 4] = a + 2;
    indices[slot + 5] = a + 3;
  }
  return { vertices: count * 2, indexCount: (count - 1) * 6 };
}

function writeVertex(positions: Float32Array, vertex: number, x: number, y: number, z: number): void {
  positions[vertex * 3] = x;
  positions[vertex * 3 + 1] = y;
  positions[vertex * 3 + 2] = z;
}

function segmentNormal(ax: number, az: number, bx: number, bz: number): { x: number; z: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const length = Math.hypot(dx, dz);
  if (length < 1e-8) return { x: 1, z: 0 };
  return { x: -dz / length, z: dx / length };
}

function jointOffset(
  points: readonly RibbonPoint[],
  start: number,
  count: number,
  index: number,
  half: number,
): { x: number; z: number } {
  const current = points[start + index];
  const before = points[start + Math.max(0, index - 1)];
  const after = points[start + Math.min(count - 1, index + 1)];
  if (!current || !before || !after) return { x: half, z: 0 };
  const incoming = index === 0 ? segmentNormal(current.x, current.z, after.x, after.z) : segmentNormal(before.x, before.z, current.x, current.z);
  const outgoing =
    index === count - 1 ? incoming : segmentNormal(current.x, current.z, after.x, after.z);
  let x = incoming.x + outgoing.x;
  let z = incoming.z + outgoing.z;
  const length = Math.hypot(x, z);
  if (length < 1e-6) return { x: incoming.x * half, z: incoming.z * half };
  x /= length;
  z /= length;
  const dot = x * outgoing.x + z * outgoing.z;
  const scale = half / Math.max(Math.abs(dot), 1 / MAX_MITER);
  return { x: x * scale, z: z * scale };
}
