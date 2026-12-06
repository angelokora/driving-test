import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { SEDAN_MEASURES, fitCarModel, type FitTarget } from '../src/scene/carModel';

const target: FitTarget = {
  wheelbase: DEFAULTS.vehicle.wheelbase,
  width: 1.75,
  height: 1.45,
  wheelRadius: 0.33,
  wheelLateral: 0.75,
};

describe('mise à l’échelle du modèle', () => {
  const fit = fitCarModel(SEDAN_MEASURES, target);

  it('étire la caisse pour l’empattement et la largeur, sans ovaliser les roues', () => {
    expect(fit.bodyScale.z).toBeCloseTo(2.5 / 1.32, 6);
    expect(fit.bodyScale.x).toBeCloseTo(target.width / 1.5, 6);
    expect(fit.bodyScale.y).toBeCloseTo(1.45 / 1.15, 6);
    expect(fit.bodyScale.x).not.toBeCloseTo(fit.bodyScale.z, 2);
    expect(fit.wheelScale).toBeCloseTo(0.33 / 0.3, 6);
    expect(fit.length).toBeCloseTo(SEDAN_MEASURES.bodyLength * (target.wheelbase / (SEDAN_MEASURES.frontZ - SEDAN_MEASURES.rearZ)), 2);
  });

  it('pose les roues sur l’essieu arrière et à un empattement devant', () => {
    expect(fit.shiftZ + SEDAN_MEASURES.rearZ * fit.bodyScale.z).toBeCloseTo(0, 6);
    expect(fit.shiftZ + SEDAN_MEASURES.frontZ * fit.bodyScale.z).toBeCloseTo(target.wheelbase, 6);
    expect(fit.wheels.rearLeft).toEqual({ x: 0.75, y: 0.33, z: 0 });
    expect(fit.wheels.rearRight.x).toBeLessThan(0);
    expect(fit.wheels.frontLeft.z).toBe(target.wheelbase);
    expect(fit.wheels.frontRight.z).toBe(target.wheelbase);
    expect(fit.wheels.frontLeft.x).toBeGreaterThan(0);
  });
});
