import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { roadWheelAngleRadians } from '../src/sim/steering';
import {
  bodyPoint,
  createVehicleState,
  integrateBicycle,
  resetVehicle,
  stepVehicle,
  type VehicleInput,
  type VehicleSettings,
  type VehicleState,
} from '../src/sim/vehicle';

const settings: VehicleSettings = {
  wheelbase: DEFAULTS.vehicle.wheelbase,
  maxForwardKmh: DEFAULTS.vehicle.maxForwardKmh,
  maxReverseKmh: DEFAULTS.vehicle.maxReverseKmh,
  acceleration: DEFAULTS.vehicle.acceleration,
  braking: DEFAULTS.vehicle.braking,
  naturalDeceleration: DEFAULTS.vehicle.naturalDeceleration,
  reverseHoldMs: DEFAULTS.vehicle.reverseHoldMs,
};

const dt = DEFAULTS.simulation.fixedDt;
const coast: VehicleInput = { throttle: false, brake: false, roadWheelAngle: 0 };
const throttle: VehicleInput = { throttle: true, brake: false, roadWheelAngle: 0 };
const brake: VehicleInput = { throttle: false, brake: true, roadWheelAngle: 0 };

function run(state: VehicleState, input: VehicleInput, seconds: number): VehicleState {
  const steps = Math.round(seconds / dt);
  let current = state;
  for (let i = 0; i < steps; i++) current = stepVehicle(current, input, dt, settings);
  return current;
}

function forward(heading: number): { x: number; z: number } {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

/** Composante Y de forward_avant × forward_après. Négative = lacet vers la droite. */
function crossY(before: { x: number; z: number }, after: { x: number; z: number }): number {
  return before.z * after.x - before.x * after.z;
}

const fullLock = roadWheelAngleRadians(DEFAULTS.steering.maxTurns, 0, DEFAULTS.steering.steeringRatio);

describe('véhicule', () => {
  it('avance en ligne droite volant droit et dérive nulle', () => {
    const state = run(createVehicleState(), throttle, 2);
    expect(state.x).toBe(0);
    expect(state.heading).toBe(0);
    expect(state.z).toBeGreaterThan(0);
    expect(state.gear).toBe('forward');
  });

  it('accélère à 2 m/s² jusqu’à 30 km/h, puis ralentit à 1 m/s²', () => {
    const moving = run(createVehicleState(), throttle, 1);
    expect(moving.speed).toBeCloseTo(2, 5);

    const capped = run(createVehicleState(), throttle, 8);
    expect(capped.speed).toBeCloseTo(settings.maxForwardKmh / 3.6, 4);

    const coasting = run({ ...createVehicleState(), speed: 5 }, coast, 1);
    expect(coasting.speed).toBeCloseTo(4, 4);
  });

  it('freine jusqu’à 0 sans repartir en arrière avant 300 ms', () => {
    const stopped = stepVehicle({ ...createVehicleState(), speed: 4 }, brake, 1, settings);
    expect(stopped.speed).toBe(0);
    expect(stopped.gear).toBe('forward');

    const held = run(stopped, brake, 0.3);
    expect(held.speed).toBe(0);
    expect(held.gear).toBe('forward');
  });

  it('après plus de 300 ms à l’arrêt sur ↓, la voiture recule jusqu’à 10 km/h', () => {
    const still = run(createVehicleState(), brake, 0.3);
    expect(still.speed).toBe(0);

    const started = stepVehicle(still, brake, dt, settings);
    expect(started.gear).toBe('reverse');
    expect(started.speed).toBeLessThan(0);

    const capped = run(createVehicleState(), brake, 4);
    expect(capped.speed).toBeCloseTo(-settings.maxReverseKmh / 3.6, 4);
  });

  it('en marche arrière, ↑ freine puis repart en avant après 300 ms', () => {
    const reversing = { ...createVehicleState(), speed: -1, gear: 'reverse' as const };
    const braking = stepVehicle(reversing, throttle, 0.1, settings);
    expect(braking.speed).toBeCloseTo(-0.5, 5);
    expect(braking.gear).toBe('reverse');

    const stopped = run(reversing, throttle, 0.2);
    expect(stopped.speed).toBe(0);
    expect(stopped.gear).toBe('reverse');

    const waiting = run(stopped, throttle, 0.3);
    expect(waiting.speed).toBe(0);
    expect(waiting.gear).toBe('reverse');

    const forwardAgain = stepVehicle(waiting, throttle, dt, settings);
    expect(forwardAgain.gear).toBe('forward');
    expect(forwardAgain.speed).toBeGreaterThan(0);
  });

  it('volant à droite en marche avant : la voiture tourne vers sa droite', () => {
    const before = forward(0);
    const state = run(createVehicleState(), { ...throttle, roadWheelAngle: fullLock }, 2);
    const after = forward(state.heading);
    expect(state.heading).toBeLessThan(0);
    expect(state.x).toBeLessThan(0);
    expect(crossY(before, after)).toBeLessThan(0);
  });

  it('volant à droite en marche arrière : le nez part vers la gauche', () => {
    const before = forward(0);
    let state: VehicleState = { ...createVehicleState(), speed: -3, gear: 'reverse' };
    for (let i = 0; i < 30; i++) {
      state = stepVehicle(state, { throttle: false, brake: true, roadWheelAngle: fullLock }, dt, settings);
    }
    const after = forward(state.heading);
    expect(state.heading).toBeGreaterThan(0);
    expect(after.x).toBeGreaterThan(0);
    expect(crossY(before, after)).toBeGreaterThan(0);
  });

  it('à vitesse nulle, un angle de roues ne change pas le cap', () => {
    const state = stepVehicle(createVehicleState(), { ...coast, roadWheelAngle: fullLock }, 1, settings);
    expect(state.heading).toBe(0);
    expect(state.x).toBe(0);
    expect(state.z).toBe(0);
  });

  it('le rayon de braquage à la butée vaut empattement / tan(angle max)', () => {
    const expected = settings.wheelbase / Math.tan(fullLock);
    let state: VehicleState = { ...createVehicleState(), speed: 4 };
    const steps = 600;
    for (let i = 0; i < steps; i++) {
      state = integrateBicycle(state, fullLock, dt, settings.wheelbase);
    }
    const path = 4 * dt * steps;
    const radius = path / Math.abs(state.heading);
    expect(radius).toBeCloseTo(expected, 3);
    expect(expected).toBeCloseTo(3.44, 2);
  });

  it('une dérive négative tire à gauche, et le volant opposé remet droit', () => {
    const bias = DEFAULTS.vehicle.biasTurns;
    const pulling = roadWheelAngleRadians(0, bias, DEFAULTS.steering.steeringRatio);
    const before = forward(0);
    const turned = run(createVehicleState(), { ...throttle, roadWheelAngle: pulling }, 3);
    expect(bias).toBeLessThan(0);
    expect(pulling).toBeLessThan(0);
    expect(turned.heading).toBeGreaterThan(0);
    expect(crossY(before, forward(turned.heading))).toBeGreaterThan(0);

    const corrected = roadWheelAngleRadians(-bias, bias, DEFAULTS.steering.steeringRatio);
    expect(corrected).toBeCloseTo(0, 10);
    const straight = run(createVehicleState(), { ...throttle, roadWheelAngle: corrected }, 3);
    expect(straight.heading).toBeCloseTo(0, 8);
    expect(straight.x).toBeCloseTo(0, 6);
  });

  it('reprend une pose de départ et place un point du châssis', () => {
    const reset = resetVehicle({ x: 4, z: -2, heading: Math.PI / 2 });
    expect(reset).toMatchObject({ x: 4, z: -2, heading: Math.PI / 2, speed: 0, gear: 'forward' });
    const origin = bodyPoint({ x: 0, z: 0, heading: 0 }, 1, 2.5);
    expect(origin).toEqual({ x: 1, z: 2.5 });
  });
});
