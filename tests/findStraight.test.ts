import { describe, expect, it } from 'vitest';
import {
  createFindStraight,
  createStraightState,
  formatAverageWheel,
  formatHiddenBias,
  longStraight,
  offsetFromStraight,
  stepStraight,
  straightSpeedMps,
  STRAIGHT_SPEED_KMH,
} from '../src/exercises/findStraight';
import { gaugePercent } from '../src/ui/offsetGauge';

const start = { x: 0, z: 0, heading: 0 };

function at(x: number, z: number, wheelTurns: number, dt: number, onTrack = true) {
  return { x, z, wheelTurns, dt, onTrack };
}

describe('trouver le vrai tout droit', () => {
  it('mesure l’écart signé : positif à droite, le long de la droite', () => {
    expect(offsetFromStraight(0, 10, start)).toEqual({ along: 10, lateral: 0 });
    expect(offsetFromStraight(-2, 0, start).lateral).toBeCloseTo(2);
    expect(offsetFromStraight(2, 0, start).lateral).toBeCloseTo(-2);
  });

  it('réussit après 5 s sous 0,5 m et remet le chrono à 0 au-delà', () => {
    let state = createStraightState(0.1);
    let step = stepStraight(state, at(0, 1, -0.1, 2), 60, start);
    expect(step.state.held).toBe(2);
    expect(step.state.done).toBe(false);
    step = stepStraight(step.state, at(0, 2, -0.1, 3), 60, start);
    expect(step.state.done).toBe(true);
    expect(step.state.averageWheel).toBeCloseTo(-0.1);
    expect(step.resetCar).toBe(false);

    state = createStraightState(0);
    state = stepStraight(state, at(0, 1, 0.2, 4), 60, start).state;
    const outside = stepStraight(state, at(-0.6, 2, 0.2, 0.2), 60, start);
    expect(outside.state.held).toBe(0);
    expect(outside.resetCar).toBe(false);
    const again = stepStraight(outside.state, at(0, 3, 0.2, 4), 60, start);
    expect(again.state.done).toBe(false);
    expect(again.state.held).toBeCloseTo(4);

    expect(stepStraight(createStraightState(0), at(-0.5, 1, 0, 5), 60, start).state.done).toBe(true);
    expect(stepStraight(createStraightState(0), at(-0.51, 1, 0, 5), 60, start).state.done).toBe(false);
  });

  it('relance un essai en fin de ligne droite ou hors piste, avec la même dérive', () => {
    const end = stepStraight(createStraightState(0.2), at(0, 60, 0, 0.1), 60, start);
    expect(end.resetCar).toBe(true);
    expect(end.state.notice).toBe('fin-de-ligne');
    expect(end.state.attempts).toBe(2);
    expect(end.state.biasTurns).toBe(0.2);
    expect(end.state.held).toBe(0);

    const off = stepStraight(createStraightState(-0.1), at(0, 5, 0, 0.1, false), 60, start);
    expect(off.resetCar).toBe(true);
    expect(off.state.notice).toBe('hors-piste');
    expect(off.state.attempts).toBe(2);
    expect(off.state.biasTurns).toBe(-0.1);
  });

  it('cache une dérive tirée au hasard et la révèle au résultat', () => {
    const straight = longStraight();
    expect(straight.length).toBeGreaterThan((STRAIGHT_SPEED_KMH / 3.6) * 5);
    expect(straightSpeedMps()).toBeCloseTo(15 / 3.6);

    const exercise = createFindStraight(() => 0);
    exercise.start({ wheelTurns: 0, maxTurns: 1.5 });
    expect(exercise.biasTurns()).toBeCloseTo(-0.25);
    expect(exercise.consumeReset()).toBe(true);
    exercise.update(5, {
      wheelTurns: 0.2,
      maxTurns: 1.5,
      x: straight.start.x,
      z: straight.start.z,
      onTrack: true,
    });
    expect(exercise.result()?.lines).toEqual([
      'Cette voiture tirait à gauche de 0,25 tour',
      'Volant moyen : 0,2 tour à droite',
    ]);
    expect(formatHiddenBias(0.18)).toBe('Cette voiture tirait à droite de 0,18 tour');
    expect(formatAverageWheel(0)).toBe('Volant moyen : droit');
    expect(gaugePercent(0)).toBe(50);
    expect(gaugePercent(2)).toBe(100);
    expect(gaugePercent(-4)).toBe(0);
  });
});
