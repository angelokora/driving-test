/** Boîtes orientées dans le plan XZ. Pas de Three.js, pas de DOM. Positif = droite. */

export interface Obb {
  /** Centre. */
  x: number;
  z: number;
  heading: number;
  halfLength: number;
  halfWidth: number;
}

export interface ObbPoint {
  x: number;
  z: number;
}

/** Vrai aussi quand les boîtes se touchent. */
export function obbIntersects(a: Obb, b: Obb, epsilon = 1e-6): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  for (const axis of axesOf(a, b)) {
    const distance = Math.abs(dx * axis.x + dz * axis.z);
    if (distance > radiusOn(a, axis) + radiusOn(b, axis) + epsilon) return false;
  }
  return true;
}

export function obbCorners(box: Obb): ObbPoint[] {
  const forward = { x: Math.sin(box.heading), z: Math.cos(box.heading) };
  const right = { x: -Math.cos(box.heading), z: Math.sin(box.heading) };
  const signs = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const;
  return signs.map(([lengthSign, widthSign]) => ({
    x: box.x + lengthSign * box.halfLength * forward.x + widthSign * box.halfWidth * right.x,
    z: box.z + lengthSign * box.halfLength * forward.z + widthSign * box.halfWidth * right.z,
  }));
}

export function pointInObb(point: ObbPoint, box: Obb, epsilon = 1e-6): boolean {
  const dx = point.x - box.x;
  const dz = point.z - box.z;
  const along = dx * Math.sin(box.heading) + dz * Math.cos(box.heading);
  const lateral = dx * -Math.cos(box.heading) + dz * Math.sin(box.heading);
  return Math.abs(along) <= box.halfLength + epsilon && Math.abs(lateral) <= box.halfWidth + epsilon;
}

export function obbContained(inner: Obb, outer: Obb): boolean {
  return obbCorners(inner).every((corner) => pointInObb(corner, outer));
}

export function headingError(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function axesOf(a: Obb, b: Obb): ObbPoint[] {
  return [a.heading, a.heading + Math.PI / 2, b.heading, b.heading + Math.PI / 2].map((heading) => ({
    x: Math.sin(heading),
    z: Math.cos(heading),
  }));
}

function radiusOn(box: Obb, axis: ObbPoint): number {
  const forward = Math.abs(Math.sin(box.heading) * axis.x + Math.cos(box.heading) * axis.z);
  const right = Math.abs(-Math.cos(box.heading) * axis.x + Math.sin(box.heading) * axis.z);
  return box.halfLength * forward + box.halfWidth * right;
}
