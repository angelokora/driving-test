import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { vehicleBox } from '../src/exercises/parallelParking';
import { obbCorners, obbIntersects } from '../src/sim/obb';
import {
  TRACK,
  advanceStraight,
  advanceTurn,
  distanceToCenterline,
  isOnTrack,
  poseAlong,
  trackLength,
  type Pose,
} from '../src/sim/track';
import { zoneGeometry } from '../src/scene/trackMesh';

describe('circuit', () => {
  it('se referme à moins de 1 cm', () => {
    const origin = TRACK.segments[0]?.start;
    if (!origin) throw new Error('segment manquant');
    const end = poseAlong(TRACK, trackLength());
    expect(Math.hypot(end.x - origin.x, end.z - origin.z)).toBeLessThan(0.01);
    expect(Math.atan2(Math.sin(end.heading - origin.heading), Math.cos(end.heading - origin.heading))).toBeCloseTo(0, 2);
  });

  it('démarre dans une place libre, sans chevaucher une voiture garée', () => {
    expect(isOnTrack(TRACK.start.x, TRACK.start.z)).toBe(true);
    expect(TRACK.start.heading).toBeCloseTo(-Math.PI / 2);
    const spawn = vehicleBox(TRACK.start);
    for (const parked of TRACK.parked) {
      expect(obbIntersects(spawn, vehicleBox(parked))).toBe(false);
    }
  });

  it('offre trois places de créneau aux longueurs prévues, libres', () => {
    const lengths = TRACK.bays.map((bay) => bay.length);
    expect(lengths).toEqual([8.5, 7, 6.2]);
    for (const bay of TRACK.bays) {
      const fitted = {
        x: bay.pose.x,
        z: bay.pose.z,
        heading: bay.pose.heading,
        halfLength: DEFAULTS.vehicle.length / 2,
        halfWidth: DEFAULTS.vehicle.width / 2,
      };
      for (const parked of TRACK.parked) {
        expect(obbIntersects(fitted, vehicleBox(parked))).toBe(false);
      }
    }
  });

  it('compte le parking, l’allée et la bande comme roulables, pas l’herbe', () => {
    expect(isOnTrack(TRACK.start.x, TRACK.start.z)).toBe(true);
    expect(isOnTrack(10, 0)).toBe(true);
    const band = TRACK.zones[2];
    if (!band) throw new Error('bande manquante');
    expect(isOnTrack(band.x, band.z)).toBe(true);
    expect(isOnTrack(0, -30)).toBe(false);
    expect(TRACK.segments[0]?.kind).toBe('straight');
    expect(TRACK.segments[0]?.length).toBeGreaterThanOrEqual(80);
    expect(DEFAULTS.vehicle.length).toBeCloseTo(4.387);
    expect(DEFAULTS.vehicle.width).toBeCloseTo(1.79);
  });

  it('garde la ligne médiane et le bord de chaussée cohérents', () => {
    const origin = TRACK.segments[0]?.start;
    if (!origin) throw new Error('segment manquant');
    expect(distanceToCenterline(origin.x, origin.z)).toBeCloseTo(0, 4);
    const rightX = -Math.cos(origin.heading);
    const rightZ = Math.sin(origin.heading);
    expect(isOnTrack(origin.x + rightX * 2, origin.z + rightZ * 2)).toBe(true);
    expect(isOnTrack(origin.x + rightX * (TRACK.width / 2 + 4), origin.z + rightZ * (TRACK.width / 2 + 4))).toBe(false);
  });

  it('sort du parking en ligne droite puis par un quart de tour, sans quitter le roulable', () => {
    const samples = driveOut(TRACK.start);
    for (const sample of samples) {
      const box = vehicleBox(sample);
      for (const corner of obbCorners(box)) {
        expect(isOnTrack(corner.x, corner.z)).toBe(true);
      }
      for (const parked of TRACK.parked) {
        expect(obbIntersects(box, vehicleBox(parked))).toBe(false);
      }
    }
  });

  it('oriente chaque triangle de zone vers le haut', () => {
    const geometry = zoneGeometry([
      { x: 1, z: 2, heading: 0, halfLength: 4, halfWidth: 2 },
      { x: -3, z: 5, heading: 0.8, halfLength: 3, halfWidth: 1.5 },
      TRACK.zones[0] ?? { x: 0, z: 0, heading: 0, halfLength: 1, halfWidth: 1 },
    ]);
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    if (!index) throw new Error('index manquant');
    expect(index.count).toBeGreaterThan(0);
    for (let triangle = 0; triangle < index.count; triangle += 3) {
      const a = vertex(position, index.getX(triangle));
      const b = vertex(position, index.getX(triangle + 1));
      const c = vertex(position, index.getX(triangle + 2));
      const normalY = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      expect(normalY).toBeGreaterThan(0);
    }
  });
});

function driveOut(start: Pose): Pose[] {
  const samples: Pose[] = [];
  for (let distance = 0; distance <= 6; distance += 0.25) {
    samples.push(advanceStraight(start, distance));
  }
  const pulled = advanceStraight(start, 6);
  for (let angle = 0; angle <= Math.PI / 2; angle += 0.05) {
    samples.push(advanceTurn(pulled, 5, -angle));
  }
  return samples;
}

function vertex(
  position: { getX(index: number): number; getY(index: number): number; getZ(index: number): number },
  index: number,
): { x: number; y: number; z: number } {
  return { x: position.getX(index), y: position.getY(index), z: position.getZ(index) };
}
