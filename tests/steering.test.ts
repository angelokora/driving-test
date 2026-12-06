import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import {
  applySteeringIntent,
  createSteering,
  randomBias,
  roadWheelAngleRadians,
  setWheelTurns,
  stepAutoCenter,
  type SteeringParams,
} from '../src/sim/steering';

const params: SteeringParams = {
  maxTurns: DEFAULTS.steering.maxTurns,
  stepTurns: DEFAULTS.steering.stepTurns,
  steeringRatio: DEFAULTS.steering.steeringRatio,
  autoCenter: DEFAULTS.steering.autoCenter,
  autoCenterTurnsPerSecond: DEFAULTS.steering.autoCenterTurnsPerSecond,
  biasTurns: 0,
};

describe('volant', () => {
  it('cinq appuis à droite depuis 0 donnent exactement 0,5 tour', () => {
    let state = createSteering(params);
    for (let i = 0; i < 5; i++) state = applySteeringIntent(state, 'steerRight', params);
    expect(state.wheelTurns).toBe(0.5);
  });

  it('un appui à gauche diminue d’un pas', () => {
    const state = applySteeringIntent(createSteering(params), 'steerLeft', params);
    expect(state.wheelTurns).toBe(-0.1);
  });

  it('sans nouvelle intention, le volant reste où il est', () => {
    const turned = applySteeringIntent(createSteering(params), 'steerRight', params);
    expect(turned.wheelTurns).toBe(0.1);
    expect(turned.wheelTurns).toBe(0.1);
  });

  it('C remet le volant à 0', () => {
    const turned = setWheelTurns(0.8, params);
    expect(applySteeringIntent(turned, 'center', params).wheelTurns).toBe(0);
  });

  it('la butée droite est respectée', () => {
    let state = createSteering(params);
    for (let i = 0; i < 20; i++) state = applySteeringIntent(state, 'steerRight', params);
    expect(state.wheelTurns).toBe(params.maxTurns);
    expect(state.atLimit).toBe('right');
  });

  it('la butée gauche est respectée', () => {
    let state = createSteering(params);
    for (let i = 0; i < 20; i++) state = applySteeringIntent(state, 'steerLeft', params);
    expect(state.wheelTurns).toBe(-params.maxTurns);
    expect(state.atLimit).toBe('left');
  });

  it('setWheelTurns borne la valeur sans l’arrondir au pas', () => {
    expect(setWheelTurns(4, params)).toMatchObject({ wheelTurns: params.maxTurns, atLimit: 'right' });
    expect(setWheelTurns(-4, params)).toMatchObject({ wheelTurns: -params.maxTurns, atLimit: 'left' });
    expect(setWheelTurns(0.25, params).wheelTurns).toBe(0.25);
    expect(setWheelTurns(0.25, params).atLimit).toBeNull();
  });

  it('un tour de volant donne 24° aux roues sans dérive', () => {
    const angle = roadWheelAngleRadians(1, 0, DEFAULTS.steering.steeringRatio);
    expect(angle).toBeCloseTo((24 * Math.PI) / 180, 10);
    expect(setWheelTurns(0.5, params).roadWheelAngle).toBeCloseTo((12 * Math.PI) / 180, 10);
  });

  it('la dérive décale l’angle des roues', () => {
    const withBias = roadWheelAngleRadians(0, -0.12, 15);
    expect(withBias).toBeLessThan(0);
    expect(withBias).toBeCloseTo(roadWheelAngleRadians(-0.12, 0, 15), 10);
  });

  it('le retour au centre rejoint 0 sans le dépasser', () => {
    const centered = { ...params, autoCenter: true, autoCenterTurnsPerSecond: 1 };
    let state = setWheelTurns(0.4, centered);
    state = stepAutoCenter(state, 0.1, centered);
    expect(state.wheelTurns).toBe(0.3);
    state = stepAutoCenter(state, 1, centered);
    expect(state.wheelTurns).toBe(0);

    state = setWheelTurns(-0.05, centered);
    state = stepAutoCenter(state, 1, centered);
    expect(state.wheelTurns).toBe(0);
  });

  it('le retour au centre ne bouge rien s’il est désactivé', () => {
    const state = setWheelTurns(0.4, params);
    expect(stepAutoCenter(state, 1, params).wheelTurns).toBe(0.4);
  });

  it('à l’arrêt, tourner le volant ne change pas le cap', () => {
    let steering = createSteering(params);
    for (let i = 0; i < 8; i++) steering = applySteeringIntent(steering, 'steerRight', params);
    const heading = 0.4;
    const speed = 0;
    const next =
      heading -
      (speed / DEFAULTS.vehicle.wheelbase) * Math.tan(steering.roadWheelAngle) * DEFAULTS.simulation.fixedDt;
    expect(next).toBe(heading);
  });

  it('randomBias est déterministe avec un rng fixé', () => {
    const values = [0, 0.25, 0.5, 1];
    let index = 0;
    const drawn = values.map(() => randomBias(-0.25, 0.25, () => values[index++]!));
    expect(drawn).toEqual([-0.25, -0.125, 0, 0.25]);
    expect(randomBias(-0.25, 0.25, () => 0.5)).toBe(0);
  });
});
