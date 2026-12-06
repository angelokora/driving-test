import { describe, expect, it } from 'vitest';
import { polylineToRibbon, ribbonIndexCount, ribbonVertexCount } from '../src/scene/ribbon';

function distance(positions: Float32Array, a: number, b: number): number {
  const ax = positions[a * 3] ?? 0;
  const ay = positions[a * 3 + 1] ?? 0;
  const az = positions[a * 3 + 2] ?? 0;
  const bx = positions[b * 3] ?? 0;
  const by = positions[b * 3 + 1] ?? 0;
  const bz = positions[b * 3 + 2] ?? 0;
  return Math.hypot(ax - bx, ay - by, az - bz);
}

describe('ruban', () => {
  it('donne la largeur demandée et le bon nombre de sommets', () => {
    const points = [
      { x: 0, z: 0 },
      { x: 0, z: 4 },
    ];
    const positions = new Float32Array(ribbonVertexCount(points.length) * 3);
    const indices = new Uint32Array(ribbonIndexCount(points.length));
    const filled = polylineToRibbon(points, 1.5, positions, indices, 0.05);
    expect(filled.vertices).toBe(4);
    expect(filled.indexCount).toBe(6);
    expect(distance(positions, 0, 1)).toBeCloseTo(1.5);
    expect(positions[1]).toBeCloseTo(0.05);
    expect(indices[0]).toBe(0);
    expect(indices[5]).toBe(3);
  });

  it('un seul point ne produit pas de ruban', () => {
    const positions = new Float32Array(12);
    const indices = new Uint32Array(6);
    const filled = polylineToRibbon([{ x: 2, z: 3 }], 1, positions, indices);
    expect(filled).toEqual({ vertices: 0, indexCount: 0 });
  });

  it('trois points alignés font deux segments', () => {
    const points = [
      { x: 0, z: 0 },
      { x: 3, z: 0 },
      { x: 6, z: 0 },
    ];
    const positions = new Float32Array(ribbonVertexCount(3) * 3);
    const indices = new Uint32Array(ribbonIndexCount(3));
    const filled = polylineToRibbon(points, 0.4, positions, indices);
    expect(filled.vertices).toBe(6);
    expect(filled.indexCount).toBe(12);
    expect(distance(positions, 2, 3)).toBeCloseTo(0.4);
  });

  it('un angle vif ne fait pas exploser la largeur', () => {
    const points = [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 1, z: 1 },
    ];
    const positions = new Float32Array(ribbonVertexCount(3) * 3);
    const indices = new Uint32Array(ribbonIndexCount(3));
    polylineToRibbon(points, 0.2, positions, indices);
    expect(distance(positions, 2, 3)).toBeLessThan(0.2 * 3);
  });
});
