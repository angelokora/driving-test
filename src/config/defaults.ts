/**
 * Valeurs par défaut de la simulation (voir SPECIFICATIONS.md, sections 2 et 5).
 * Convention de signe pour la direction : positif = droite.
 */
export const DEFAULTS = {
  steering: {
    maxTurns: 1.5,
    stepTurns: 0.1,
    repeatMs: 150,
    steeringRatio: 15,
    autoCenter: false,
    autoCenterTurnsPerSecond: 1,
  },
  vehicle: {
    biasTurns: -0.12,
    wheelbase: 2.5,
    /** Kiri 86 après échelle uniforme (empattement 2,5 m) : boîte 4,387 × 1,790 m. */
    length: 4.387,
    width: 1.79,
    maxForwardKmh: 30,
    maxReverseKmh: 10,
    acceleration: 2,
    braking: 5,
    naturalDeceleration: 1,
    reverseHoldMs: 300,
  },
  simulation: {
    fixedDt: 1 / 60,
    timeScale: 1,
  },
  display: {
    view: 'chase' as 'top' | 'cockpit' | 'chase',
    topViewOrientation: 'car' as 'north' | 'car',
    showTrajectory: true,
    showTireTracks: false,
    highlightFrontWheels: true,
    rearMirror: false,
    showBias: false,
    shadows: true,
  },
} as const;

export type Defaults = typeof DEFAULTS;
