/**
 * Volant en tours. Positif = droite.
 * Pas de Three.js, pas de DOM : la simulation reçoit des intentions.
 * La dérive (`biasTurns`) s'ajoute à la position du volant pour l'angle des roues.
 */

export interface SteeringParams {
  maxTurns: number;
  stepTurns: number;
  steeringRatio: number;
  autoCenter: boolean;
  autoCenterTurnsPerSecond: number;
  /** Tours de volant. Positif = la voiture tire à droite. */
  biasTurns: number;
}

export interface SteeringState {
  /** Tours de volant. Positif = droite. */
  wheelTurns: number;
  /** Radians. Positif = roues à droite. */
  roadWheelAngle: number;
  atLimit: 'left' | 'right' | null;
}

export type SteeringIntent = 'steerLeft' | 'steerRight' | 'center';

const TURN_SNAP = 1e9;

export function snapTurns(value: number): number {
  return Math.round(value * TURN_SNAP) / TURN_SNAP;
}

/** `(wheelTurns + biasTurns) × 360° / steeringRatio`, converti en radians. */
export function roadWheelAngleRadians(
  wheelTurns: number,
  biasTurns: number,
  steeringRatio: number,
): number {
  const degrees = ((wheelTurns + biasTurns) * 360) / steeringRatio;
  return (degrees * Math.PI) / 180;
}

export function setWheelTurns(value: number, params: SteeringParams): SteeringState {
  const clamped = Math.min(params.maxTurns, Math.max(-params.maxTurns, value));
  const wheelTurns = Math.min(params.maxTurns, Math.max(-params.maxTurns, snapTurns(clamped)));
  const atLimit =
    wheelTurns >= params.maxTurns - 1e-9 ? 'right' : wheelTurns <= -params.maxTurns + 1e-9 ? 'left' : null;
  return {
    wheelTurns,
    roadWheelAngle: roadWheelAngleRadians(wheelTurns, params.biasTurns, params.steeringRatio),
    atLimit,
  };
}

export function createSteering(params: SteeringParams): SteeringState {
  return setWheelTurns(0, params);
}

export function applySteeringIntent(
  state: SteeringState,
  intent: SteeringIntent,
  params: SteeringParams,
): SteeringState {
  if (intent === 'center') return setWheelTurns(0, params);
  const delta = intent === 'steerRight' ? params.stepTurns : -params.stepTurns;
  return setWheelTurns(state.wheelTurns + delta, params);
}

/** Tirage uniforme dans [min, max]. `rng` renvoie un nombre dans [0, 1). */
export function randomBias(min: number, max: number, rng: () => number): number {
  return min + (max - min) * rng();
}

/** Ramène le volant vers 0 sans le dépasser, si le retour au centre est actif. */
export function stepAutoCenter(state: SteeringState, dt: number, params: SteeringParams): SteeringState {
  if (!params.autoCenter || dt <= 0 || state.wheelTurns === 0) return state;
  const delta = params.autoCenterTurnsPerSecond * dt;
  const next = state.wheelTurns > 0 ? Math.max(0, state.wheelTurns - delta) : Math.min(0, state.wheelTurns + delta);
  return setWheelTurns(next, params);
}
