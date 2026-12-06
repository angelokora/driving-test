/** Pas fixe découplé du rendu. Le delta d'image est borné pour éviter un saut au retour sur l'onglet. */

export const MAX_FRAME_DT = 0.25;

export interface FixedLoop {
  accumulator: number;
}

export interface LoopOptions {
  fixedDt: number;
  timeScale: number;
  paused: boolean;
  maxFrameDt?: number;
}

export function createLoop(): FixedLoop {
  return { accumulator: 0 };
}

export function stepLoop(
  loop: FixedLoop,
  frameDt: number,
  options: LoopOptions,
  tick: (dt: number) => void,
): FixedLoop {
  if (options.paused) return loop;

  const maxFrameDt = options.maxFrameDt ?? MAX_FRAME_DT;
  const clamped = Math.min(Math.max(frameDt, 0), maxFrameDt);
  let accumulator = loop.accumulator + clamped * Math.max(options.timeScale, 0);
  const maxSteps = Math.max(1, Math.ceil(maxFrameDt / options.fixedDt) + 1);
  let steps = 0;
  while (accumulator >= options.fixedDt && steps < maxSteps) {
    tick(options.fixedDt);
    accumulator -= options.fixedDt;
    steps += 1;
  }
  return { accumulator };
}
