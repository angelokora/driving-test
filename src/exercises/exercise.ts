/** Socle commun des exercices. Pas de Three.js, pas de DOM. */

export interface ExerciseVehicleState {
  wheelTurns: number;
  maxTurns: number;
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
