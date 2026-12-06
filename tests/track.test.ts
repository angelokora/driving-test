import { describe, expect, it } from 'vitest';
import {
  TRACK,
  distanceToCenterline,
  isOnTrack,
  poseAlong,
  trackLength,
} from '../src/sim/track';

function straightsLength(track: typeof TRACK): number {
  const first = track.segments[0];
  return first ? first.length : 0;
}

describe('circuit', () => {
  it('a deux droites d’environ 60 m, un virage large et un virage serré', () => {
    const straights = TRACK.segments.filter((segment) => segment.kind === 'straight');
    const arcs = TRACK.segments.filter((segment) => segment.kind === 'arc');
    expect(straights).toHaveLength(2);
    expect(arcs).toHaveLength(2);
    for (const straight of straights) {
      expect(straight.length).toBeGreaterThan(55);
      expect(straight.length).toBeLessThan(65);
    }
    const radii = arcs.map((arc) => arc.radius).sort((a, b) => a - b);
    expect(radii[0]).toBe(6);
    expect(radii[1]).toBe(18);
    expect(TRACK.width).toBe(6);
    expect(TRACK.parked).toHaveLength(2);
  });

  it('a une longueur égale à la somme des segments et se referme', () => {
    const length = trackLength();
    const summed = TRACK.segments.reduce((sum, segment) => sum + segment.length, 0);
    expect(length).toBeCloseTo(summed, 6);
    expect(length).toBeGreaterThan(150);
    expect(length).toBeLessThan(280);
    const end = poseAlong(TRACK, length);
    expect(end.x).toBeCloseTo(TRACK.start.x, 4);
    expect(end.z).toBeCloseTo(TRACK.start.z, 4);
    expect(Math.sin(end.heading)).toBeCloseTo(Math.sin(TRACK.start.heading), 4);
    expect(Math.cos(end.heading)).toBeCloseTo(Math.cos(TRACK.start.heading), 4);
    const onArc = poseAlong(TRACK, straightsLength(TRACK) + 2);
    expect(distanceToCenterline(onArc.x, onArc.z)).toBeCloseTo(0, 4);
  });

  it('place le départ sur la piste, dans le sens de la piste', () => {
    expect(isOnTrack(TRACK.start.x, TRACK.start.z)).toBe(true);
    expect(distanceToCenterline(TRACK.start.x, TRACK.start.z)).toBeCloseTo(0, 5);
    const ahead = poseAlong(TRACK, 1);
    expect(ahead.x - TRACK.start.x).toBeCloseTo(Math.sin(TRACK.start.heading), 5);
    expect(ahead.z - TRACK.start.z).toBeCloseTo(Math.cos(TRACK.start.heading), 5);
  });

  it('est sur la piste au centre et hors piste à 4 m du bord', () => {
    expect(isOnTrack(TRACK.start.x, TRACK.start.z)).toBe(true);
    const rightX = -Math.cos(TRACK.start.heading);
    const rightZ = Math.sin(TRACK.start.heading);
    const outside = TRACK.width / 2 + 4;
    expect(isOnTrack(TRACK.start.x + rightX * outside, TRACK.start.z + rightZ * outside)).toBe(false);
    expect(distanceToCenterline(TRACK.start.x + rightX * 2, TRACK.start.z + rightZ * 2)).toBeCloseTo(2, 4);
    expect(isOnTrack(TRACK.start.x + rightX * 2, TRACK.start.z + rightZ * 2)).toBe(true);
  });
});
