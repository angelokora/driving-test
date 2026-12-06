import type { Exercise, ExerciseResult } from './exercise';
import { randomBias } from '../sim/steering';
import { TRACK, type Pose } from '../sim/track';

export const STRAIGHT_SPEED_KMH = 15;
export const STRAIGHT_TOLERANCE_M = 0.5;
export const STRAIGHT_HOLD_SECONDS = 5;
export const STRAIGHT_BIAS_MIN = -0.25;
export const STRAIGHT_BIAS_MAX = 0.25;

export function straightSpeedMps(): number {
  return STRAIGHT_SPEED_KMH / 3.6;
}

/** La longue ligne droite du circuit : le premier segment. */
export function longStraight(track = TRACK): { start: Pose; length: number } {
  const segment = track.segments[0];
  if (!segment || segment.kind !== 'straight') throw new Error('la ligne droite est introuvable');
  return { start: segment.start, length: segment.length };
}

/** `lateral` positif = à droite de l’axe. `along` avance le long de la droite. */
export function offsetFromStraight(x: number, z: number, start: Pose): { along: number; lateral: number } {
  const forwardX = Math.sin(start.heading);
  const forwardZ = Math.cos(start.heading);
  const rightX = -Math.cos(start.heading);
  const rightZ = Math.sin(start.heading);
  const dx = x - start.x;
  const dz = z - start.z;
  return {
    along: dx * forwardX + dz * forwardZ,
    lateral: dx * rightX + dz * rightZ,
  };
}

export interface StraightInput {
  x: number;
  z: number;
  wheelTurns: number;
  onTrack: boolean;
  dt: number;
}

export interface StraightState {
  biasTurns: number;
  held: number;
  wheelIntegral: number;
  attempts: number;
  done: boolean;
  notice: 'hors-piste' | 'fin-de-ligne' | null;
  /** Secondes restantes d’affichage du message. */
  noticeLeft: number;
  lateral: number;
  averageWheel: number;
}

export function createStraightState(biasTurns: number): StraightState {
  return {
    biasTurns,
    held: 0,
    wheelIntegral: 0,
    attempts: 1,
    done: false,
    notice: null,
    noticeLeft: 0,
    lateral: 0,
    averageWheel: 0,
  };
}

export interface StraightStep {
  state: StraightState;
  /** Replacer la voiture au début, même dérive, volant inchangé. */
  resetCar: boolean;
}

/**
 * Réussite : moins de 0,5 m d’écart pendant 5 s. Dépasser 0,5 m remet ce chrono à 0.
 * La fin de la droite ou la sortie de piste lance un nouvel essai.
 */
export function stepStraight(state: StraightState, input: StraightInput, straightLength: number, start: Pose): StraightStep {
  if (state.done) return { state, resetCar: false };
  const { along, lateral } = offsetFromStraight(input.x, input.z, start);
  const noticeLeft = Math.max(0, state.noticeLeft - Math.max(input.dt, 0));
  const base = {
    ...state,
    lateral,
    notice: noticeLeft > 0 ? state.notice : null,
    noticeLeft,
  };

  if (!input.onTrack) {
    return { state: fail(base, 'hors-piste'), resetCar: true };
  }
  if (along < 0 || along >= straightLength) {
    return { state: fail(base, 'fin-de-ligne'), resetCar: true };
  }
  if (Math.abs(lateral) > STRAIGHT_TOLERANCE_M) {
    return { state: { ...base, held: 0, wheelIntegral: 0 }, resetCar: false };
  }

  const held = base.held + Math.max(input.dt, 0);
  const wheelIntegral = base.wheelIntegral + input.wheelTurns * Math.max(input.dt, 0);
  const done = held >= STRAIGHT_HOLD_SECONDS;
  return {
    state: {
      ...base,
      held,
      wheelIntegral,
      done,
      averageWheel: held > 0 ? wheelIntegral / held : 0,
    },
    resetCar: false,
  };
}

function fail(state: StraightState, notice: StraightState['notice']): StraightState {
  return {
    ...state,
    held: 0,
    wheelIntegral: 0,
    attempts: state.attempts + 1,
    notice,
    noticeLeft: 1.5,
    done: false,
  };
}

export function formatHiddenBias(biasTurns: number): string {
  const hundredths = Math.round(Math.abs(biasTurns) * 100);
  if (hundredths === 0) return 'Cette voiture allait droit';
  const side = biasTurns > 0 ? 'droite' : 'gauche';
  const unit = hundredths >= 200 ? 'tours' : 'tour';
  return `Cette voiture tirait à ${side} de ${formatHundredths(hundredths)} ${unit}`;
}

export function formatAverageWheel(turns: number): string {
  const hundredths = Math.round(Math.abs(turns) * 100);
  if (hundredths === 0) return 'Volant moyen : droit';
  const side = turns > 0 ? 'à droite' : 'à gauche';
  const unit = hundredths >= 200 ? 'tours' : 'tour';
  return `Volant moyen : ${formatHundredths(hundredths)} ${unit} ${side}`;
}

function formatHundredths(hundredths: number): string {
  const whole = Math.floor(hundredths / 100);
  const frac = hundredths % 100;
  if (frac === 0) return String(whole);
  if (frac % 10 === 0) return `${whole},${frac / 10}`;
  return `${whole},${String(frac).padStart(2, '0')}`;
}

export function straightResult(state: StraightState): ExerciseResult {
  return {
    lines: [formatHiddenBias(state.biasTurns), formatAverageWheel(state.averageWheel)],
  };
}

export interface StraightSnapshot {
  phase: 'intro' | 'play' | 'result';
  lateral: number;
  attempts: number;
  notice: StraightState['notice'];
  biasTurns: number;
  result: ExerciseResult | null;
}

export interface FindStraight extends Exercise {
  snapshot(): StraightSnapshot;
  isCruising(): boolean;
  /** Vrai une fois : la voiture doit être replacée au début de la droite. */
  consumeReset(): boolean;
  biasTurns(): number;
}

export function createFindStraight(rng: () => number = Math.random): FindStraight {
  const straight = longStraight();
  let phase: StraightSnapshot['phase'] = 'intro';
  let run = createStraightState(0);
  let pendingReset = false;

  return {
    start() {
      run = createStraightState(randomBias(STRAIGHT_BIAS_MIN, STRAIGHT_BIAS_MAX, rng));
      phase = 'play';
      pendingReset = true;
    },
    update(dt, state) {
      if (phase !== 'play' || run.done) return;
      const stepped = stepStraight(
        run,
        {
          x: state.x ?? straight.start.x,
          z: state.z ?? straight.start.z,
          wheelTurns: state.wheelTurns,
          onTrack: state.onTrack ?? true,
          dt,
        },
        straight.length,
        straight.start,
      );
      run = stepped.state;
      if (stepped.resetCar) pendingReset = true;
      if (run.done) phase = 'result';
    },
    stop() {
      phase = 'intro';
      pendingReset = false;
    },
    result() {
      return phase === 'result' ? straightResult(run) : null;
    },
    snapshot() {
      return {
        phase,
        lateral: run.lateral,
        attempts: run.attempts,
        notice: run.notice,
        biasTurns: run.biasTurns,
        result: phase === 'result' ? straightResult(run) : null,
      };
    },
    isCruising: () => phase === 'play',
    consumeReset() {
      const reset = pendingReset;
      pendingReset = false;
      return reset;
    },
    biasTurns: () => run.biasTurns,
  };
}
