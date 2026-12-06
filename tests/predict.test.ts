import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { predictPath } from '../src/sim/predict';
import { roadWheelAngleRadians } from '../src/sim/steering';
import { integrateBicycle, createVehicleState } from '../src/sim/vehicle';

const wheelbase = DEFAULTS.vehicle.wheelbase;

function fullLockAngle(): number {
  return roadWheelAngleRadians(DEFAULTS.steering.maxTurns, 0, DEFAULTS.steering.steeringRatio);
}

describe('trajectoire prévue', () => {
  it('volant droit, la trajectoire est une droite', () => {
    const path = predictPath({ x: 0, z: 0, heading: 0 }, 0, 15, 0.25);
    expect(path).toHaveLength(61);
    for (const [index, point] of path.entries()) {
      expect(point.x).toBeCloseTo(0, 6);
      expect(point.z).toBeCloseTo(index * 0.25, 6);
      expect(point.heading).toBeCloseTo(0, 6);
    }
  });

  it('à la butée, le rayon vaut empattement / tan(angle), environ 3,44 m', () => {
    const angle = fullLockAngle();
    const radius = wheelbase / Math.tan(angle);
    expect(radius).toBeCloseTo(3.44, 2);
    expect(radius).toBeLessThan(4);

    const path = predictPath({ x: 0, z: 0, heading: 0 }, angle, 15, 0.25);
    const end = path[path.length - 1];
    const turned = Math.abs(end?.heading ?? 0);
    expect(turned).toBeCloseTo(15 / radius, 6);
    expect(15 / turned).toBeCloseTo(3.44, 2);
  });

  it('une dérive à gauche courbe vers la gauche, volant droit', () => {
    const angle = roadWheelAngleRadians(0, DEFAULTS.vehicle.biasTurns, DEFAULTS.steering.steeringRatio);
    const path = predictPath({ x: 0, z: 0, heading: 0 }, angle, 15, 0.25);
    const end = path[path.length - 1];
    expect(end?.x).toBeGreaterThan(0);
  });

  it('en marche arrière, la trajectoire part derrière la voiture', () => {
    const path = predictPath({ x: 0, z: 0, heading: 0, gear: 'reverse' }, 0, 4, 0.25);
    const end = path[path.length - 1];
    expect(end?.z).toBeCloseTo(-4, 6);
  });

  it('la voiture qui garde le même angle suit la trajectoire', () => {
    const angle = fullLockAngle() / 2;
    const path = predictPath({ x: 2, z: -1, heading: 0.3 }, angle, 5, 0.25);
    let state = { ...createVehicleState(), x: 2, z: -1, heading: 0.3, speed: 1 };
    for (let i = 1; i < path.length; i++) {
      state = integrateBicycle(state, angle, 0.25, wheelbase);
      expect(state.x).toBeCloseTo(path[i]?.x ?? 0, 5);
      expect(state.z).toBeCloseTo(path[i]?.z ?? 0, 5);
      expect(state.heading).toBeCloseTo(path[i]?.heading ?? 0, 5);
    }
  });
});
