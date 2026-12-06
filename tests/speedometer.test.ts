import { describe, expect, it } from 'vitest';
import { SPEEDO_MAX_KMH, speedometerAngle } from '../src/scene/speedometer';

describe('compteur de vitesse', () => {
  it('place l’aiguille de 0 à 60 km/h et la bloque au-delà', () => {
    const start = speedometerAngle(0);
    const mid = speedometerAngle(30 / 3.6);
    const full = speedometerAngle(SPEEDO_MAX_KMH / 3.6);
    expect(mid - start).toBeCloseTo(full - mid);
    expect(full - start).toBeCloseTo((240 * Math.PI) / 180);
    expect(speedometerAngle(90 / 3.6)).toBeCloseTo(full);
    expect(speedometerAngle(-4)).toBeCloseTo(start);
  });
});