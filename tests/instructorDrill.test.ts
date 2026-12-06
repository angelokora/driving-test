import { describe, expect, it } from 'vitest';
import {
  DRILL_SUCCESS_PAUSE,
  candidateCues,
  createInstructorDrill,
  cueText,
  pickCue,
  stepHold,
  createHold,
} from '../src/exercises/instructorDrill';

const state = (wheelTurns: number, maxTurns = 1.5) => ({ wheelTurns, maxTurns });

describe('consignes du moniteur', () => {
  it('écrit les amplitudes en toutes lettres', () => {
    expect(cueText(0.25, 'left')).toBe('un quart de tour à gauche');
    expect(cueText(0.5, 'right')).toBe('un demi-tour à droite');
    expect(cueText(0.75, 'left')).toBe('trois quarts de tour à gauche');
    expect(cueText(1, 'left')).toBe('un tour à gauche');
    expect(cueText(1.5, 'right')).toBe('un tour et demi à droite');
  });

  it('ne propose aucune cible hors butée, ni « remettez droit » volant déjà droit', () => {
    for (const maxTurns of [1, 1.5, 2]) {
      for (const wheel of [-maxTurns, -0.6, -0.05, 0, 0.05, 0.06, 0.4, maxTurns]) {
        const cues = candidateCues(wheel, maxTurns);
        expect(cues.length).toBeGreaterThan(0);
        for (const cue of cues) {
          expect(cue.target).toBeGreaterThanOrEqual(-maxTurns - 1e-9);
          expect(cue.target).toBeLessThanOrEqual(maxTurns + 1e-9);
        }
        const straighten = cues.some((cue) => cue.text === 'remettez droit');
        expect(straighten).toBe(Math.abs(wheel) > 0.05);
      }
    }
    expect(candidateCues(0.2, 1.5).some((cue) => cue.text === 'remettez droit' && cue.target === 0)).toBe(true);
    for (let i = 0; i < 20; i += 1) {
      const cue = pickCue(1.5, 1.5, () => i / 20);
      expect(cue.target).toBeLessThanOrEqual(1.5);
      expect(cue.target).toBeGreaterThanOrEqual(-1.5);
    }
  });

  it('tire la consigne avec le générateur injecté', () => {
    const cues = candidateCues(0, 1.5);
    expect(pickCue(0, 1.5, () => 0)).toEqual(cues[0]);
    expect(pickCue(0, 1.5, () => 0.999)).toEqual(cues[cues.length - 1]);
  });

  it('valide après 1 s dans la tolérance et remet le chrono à 0 dehors', () => {
    let progress = createHold();
    let done = false;
    ({ progress, done } = stepHold(progress, 0.25, 0.25, 0.6));
    expect(done).toBe(false);
    ({ progress, done } = stepHold(progress, 0.25, 0.25, 0.4));
    expect(done).toBe(true);

    progress = createHold();
    ({ progress } = stepHold(progress, 0.25, 0.25, 0.6));
    ({ progress, done } = stepHold(progress, 0.4, 0.25, 0.1));
    expect(done).toBe(false);
    expect(progress.held).toBe(0);
    expect(progress.missedFirstTry).toBe(true);
    ({ progress, done } = stepHold(progress, 0.25, 0.25, 0.6));
    expect(done).toBe(false);
    expect(progress.held).toBeCloseTo(0.6);

    expect(stepHold(createHold(), 0.05, 0, 1).done).toBe(true);
    expect(stepHold(createHold(), 0.051, 0, 1).done).toBe(false);
  });

  it('compte les premiers coups et le temps moyen sur 10 consignes', () => {
    const drill = createInstructorDrill(() => 0);
    const wheel = { turns: 0 };
    drill.start(state(wheel.turns));

    const finishCue = (miss: boolean): void => {
      const target = drill.snapshot().target ?? 0;
      if (miss) {
        drill.update(0.2, state(target));
        drill.update(0.1, state(target + 0.2));
      }
      drill.update(1, state(target));
      expect(drill.snapshot().success).toBe(true);
      drill.update(DRILL_SUCCESS_PAUSE, state(target));
    };

    finishCue(true);
    for (let i = 0; i < 9; i += 1) finishCue(false);

    expect(drill.result()?.lines).toEqual([
      '9 réussites du premier coup sur 10',
      'Temps moyen : 1,03 s',
    ]);
    drill.stop();
    expect(drill.result()).toBeNull();
    expect(wheel.turns).toBe(0);
  });
});
