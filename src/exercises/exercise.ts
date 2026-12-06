/** Socle commun des exercices. Pas de Three.js, pas de DOM. */

export interface ExerciseVehicleState {
  wheelTurns: number;
  maxTurns: number;
  x?: number;
  z?: number;
  heading?: number;
  speed?: number;
  /** Faux quand la voiture a quitté la piste. */
  onTrack?: boolean;
}

export interface ExerciseResult {
  lines: string[];
}

export interface Exercise {
  start(state: ExerciseVehicleState): void;
  update(dt: number, state: ExerciseVehicleState): void;
  stop(): void;
  result(): ExerciseResult | null;
}
