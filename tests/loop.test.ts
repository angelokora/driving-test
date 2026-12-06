import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { createLoop, MAX_FRAME_DT, stepLoop } from '../src/sim/loop';

const fixedDt = DEFAULTS.simulation.fixedDt;

function countSteps(frameDt: number, options: { timeScale?: number; paused?: boolean; frames?: number }): number {
  let steps = 0;
  let loop = createLoop();
  const frames = options.frames ?? 1;
  for (let i = 0; i < frames; i++) {
    loop = stepLoop(
      loop,
      frameDt,
      { fixedDt, timeScale: options.timeScale ?? 1, paused: options.paused ?? false },
      () => {
        steps += 1;
      },
    );
  }
  return steps;
}

describe('boucle de simulation', () => {
  it('avance par pas de 1/60 s', () => {
    expect(countSteps(1, {})).toBe(Math.round(MAX_FRAME_DT / fixedDt));
    expect(countSteps(fixedDt, { frames: 60 })).toBe(60);
  });

  it('borne un long delta à 250 ms', () => {
    expect(countSteps(2, {})).toBe(15);
    expect(MAX_FRAME_DT).toBe(0.25);
  });

  it('la pause n’avance pas la simulation et conserve l’accumulateur', () => {
    let loop = stepLoop(createLoop(), fixedDt / 2, { fixedDt, timeScale: 1, paused: false }, () => {
      throw new Error('pas encore un pas complet');
    });
    expect(loop.accumulator).toBeCloseTo(fixedDt / 2, 8);
    let ticked = false;
    loop = stepLoop(loop, 1, { fixedDt, timeScale: 1, paused: true }, () => {
      ticked = true;
    });
    expect(ticked).toBe(false);
    expect(loop.accumulator).toBeCloseTo(fixedDt / 2, 8);
  });

  it('le ralenti 0,25 multiplie le temps simulé', () => {
    expect(countSteps(fixedDt, { timeScale: 0.25, frames: 60 })).toBe(15);
  });
});
