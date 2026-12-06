import { describe, expect, it } from 'vitest';
import { obbContained, obbIntersects, type Obb } from '../src/sim/obb';

function box(x: number, z: number, heading: number, halfLength = 1, halfWidth = 1): Obb {
  return { x, z, heading, halfLength, halfWidth };
}

describe('boîtes orientées', () => {
  it('sépare, touche, imbrique, et tourne de 45°', () => {
    const origin = box(0, 0, 0);
    expect(obbIntersects(origin, box(3, 0, 0))).toBe(false);
    expect(obbIntersects(origin, box(2, 0, 0))).toBe(true);
    expect(obbIntersects(origin, box(0, 0, 0, 0.4, 0.4))).toBe(true);
    expect(obbContained(box(0, 0, 0, 0.4, 0.4), origin)).toBe(true);
    expect(obbContained(origin, box(0, 0, 0, 0.4, 0.4))).toBe(false);

    const tilted = box(0, 0, Math.PI / 4, 0.5, 0.5);
    expect(obbIntersects(origin, tilted)).toBe(true);
    expect(obbIntersects(box(3, 3, 0), tilted)).toBe(false);
    expect(obbContained(tilted, origin)).toBe(true);
  });
});
