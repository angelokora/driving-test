import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { vehicleBox } from '../src/exercises/parallelParking';
import { obbIntersects } from '../src/sim/obb';
import {
  TRACK,
  distanceToCenterline,
  isOnTrack,
  poseAlong,
  trackLength,
} from '../src/sim/track';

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
    expect(DEFAULTS.vehicle.length).toBeCloseTo(4.83);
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
});
