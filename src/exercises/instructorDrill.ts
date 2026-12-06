import type { Exercise, ExerciseResult } from './exercise';

export const DRILL_LENGTH = 10;
export const DRILL_TOLERANCE = 0.05;
export const DRILL_HOLD_SECONDS = 1;
export const DRILL_SUCCESS_PAUSE = 0.45;
export const DRILL_AMOUNTS = [0.25, 0.5, 0.75, 1, 1.5] as const;

const PHRASES: Record<(typeof DRILL_AMOUNTS)[number], string> = {
  0.25: 'un quart de tour',
  0.5: 'un demi-tour',
  0.75: 'trois quarts de tour',
  1: 'un tour',
  1.5: 'un tour et demi',
};

export interface DrillCue {
  text: string;
  /** Tours de volant. Positif = droite. */
  target: number;
}

export interface HoldProgress {
  held: number;
  missedFirstTry: boolean;
  inside: boolean;
}

export interface DrillSnapshot {
  cueText: string | null;
  target: number | null;
  success: boolean;
  finished: boolean;
  ghost: boolean;
  /** Consigne en cours, de 1 à 10. */
  step: number;
  result: ExerciseResult | null;
}

export interface InstructorDrill extends Exercise {
  snapshot(): DrillSnapshot;
  toggleGhost(): void;
}

export function cueText(amount: number, direction: 'left' | 'right'): string {
  const phrase = PHRASES[amount as (typeof DRILL_AMOUNTS)[number]];
  if (!phrase) throw new Error(`amplitude inconnue : ${amount}`);
  const side = direction === 'right' ? 'à droite' : 'à gauche';
  return `${phrase} ${side}`;
}

/** Consignes possibles depuis la position actuelle. Aucune ne dépasse la butée. */
export function candidateCues(wheelTurns: number, maxTurns: number): DrillCue[] {
  const cues: DrillCue[] = [];
  for (const amount of DRILL_AMOUNTS) {
    for (const direction of ['right', 'left'] as const) {
      const sign = direction === 'right' ? 1 : -1;
      const target = wheelTurns + sign * amount;
      if (target < -maxTurns - 1e-9 || target > maxTurns + 1e-9) continue;
      cues.push({ text: cueText(amount, direction), target });
    }
  }
  if (Math.abs(wheelTurns) > DRILL_TOLERANCE) {
    cues.push({ text: 'remettez droit', target: 0 });
  }
  return cues;
}

export function pickCue(wheelTurns: number, maxTurns: number, rng: () => number): DrillCue {
  const cues = candidateCues(wheelTurns, maxTurns);
  if (cues.length === 0) throw new Error('aucune consigne possible');
  const index = Math.min(cues.length - 1, Math.floor(Math.max(rng(), 0) * cues.length));
  const cue = cues[index];
  if (!cue) throw new Error('aucune consigne possible');
  return cue;
}

export function createHold(): HoldProgress {
  return { held: 0, missedFirstTry: false, inside: false };
}

/** Réussite après 1 s dans ±0,05 tour. Sortir de la tolérance remet le chrono à 0. */
export function stepHold(
  progress: HoldProgress,
  wheelTurns: number,
  target: number,
  dt: number,
): { progress: HoldProgress; done: boolean } {
  const inside = Math.abs(wheelTurns - target) <= DRILL_TOLERANCE;
  if (!inside) {
    return {
      progress: {
        held: 0,
        missedFirstTry: progress.inside || progress.missedFirstTry,
        inside: false,
      },
      done: false,
    };
  }
  const held = progress.held + Math.max(dt, 0);
  return {
    progress: { held, missedFirstTry: progress.missedFirstTry, inside: true },
    done: held >= DRILL_HOLD_SECONDS,
  };
}

export function drillResult(firstTry: number, times: readonly number[]): ExerciseResult {
  const total = times.length;
  const average = total === 0 ? 0 : times.reduce((sum, time) => sum + time, 0) / total;
  const successLine =
    firstTry === 0
      ? `Aucune réussite du premier coup sur ${total}`
      : `${firstTry} ${firstTry > 1 ? 'réussites' : 'réussite'} du premier coup sur ${total}`;
  return {
    lines: [successLine, `Temps moyen : ${formatSeconds(average)}`],
  };
}

function formatSeconds(value: number): string {
  const hundredths = Math.round(Math.abs(value) * 100);
  const whole = Math.floor(hundredths / 100);
  const frac = hundredths % 100;
  const text =
    frac === 0 ? String(whole) : frac % 10 === 0 ? `${whole},${frac / 10}` : `${whole},${String(frac).padStart(2, '0')}`;
  return `${text} s`;
}

export function createInstructorDrill(rng: () => number = Math.random): InstructorDrill {
  let cue: DrillCue | null = null;
  let hold = createHold();
  let elapsed = 0;
  let success = false;
  let pause = 0;
  let completed = 0;
  let firstTry = 0;
  let times: number[] = [];
  let ghost = false;
  let running = false;
  let finished = false;
  let maxTurns = 1.5;

  const resetCue = (wheelTurns: number): void => {
    cue = pickCue(wheelTurns, maxTurns, rng);
    hold = createHold();
    elapsed = 0;
    success = false;
    pause = 0;
  };

  const score = (): ExerciseResult | null => (finished ? drillResult(firstTry, times) : null);

  return {
    start(state) {
      running = true;
      finished = false;
      completed = 0;
      firstTry = 0;
      times = [];
      maxTurns = state.maxTurns;
      resetCue(state.wheelTurns);
    },
    update(dt, state) {
      if (!running || finished || !cue) return;
      maxTurns = state.maxTurns;
      if (success) {
        pause += Math.max(dt, 0);
        if (pause < DRILL_SUCCESS_PAUSE) return;
        completed += 1;
        if (completed >= DRILL_LENGTH) {
          finished = true;
          running = false;
          cue = null;
          success = false;
          return;
        }
        resetCue(state.wheelTurns);
        return;
      }
      elapsed += Math.max(dt, 0);
      const stepped = stepHold(hold, state.wheelTurns, cue.target, dt);
      hold = stepped.progress;
      if (!stepped.done) return;
      times.push(elapsed);
      if (!hold.missedFirstTry) firstTry += 1;
      success = true;
      pause = 0;
    },
    stop() {
      running = false;
      finished = false;
      cue = null;
      success = false;
      ghost = false;
    },
    result: score,
    snapshot(): DrillSnapshot {
      return {
        cueText: cue?.text ?? null,
        target: cue?.target ?? null,
        success,
        finished,
        ghost,
        step: cue ? completed + 1 : completed,
        result: score(),
      };
    },
    toggleGhost() {
      ghost = !ghost;
    },
  };
}
