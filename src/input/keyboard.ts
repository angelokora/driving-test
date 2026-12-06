import type { SteeringIntent } from '../sim/steering';

/**
 * Clavier → intentions. La répétition du volant est la nôtre (`repeatMs`) :
 * les `event.repeat` du système sont ignorés.
 * ↑ et ↓ sont des niveaux (maintenus). Espace, R et M sont des fronts.
 */

export interface KeyEvent {
  type: 'keydown' | 'keyup';
  code: string;
  repeat: boolean;
  typing: boolean;
}

export interface HoldState {
  held: boolean;
  nextAt: number | null;
}

export type EdgeIntent = 'pause' | 'reset' | 'mirror';
export type ViewCommand = 'next' | 'top' | 'cockpit' | 'chase';

export interface KeyboardState {
  left: HoldState;
  right: HoldState;
  throttle: boolean;
  brake: boolean;
  queued: SteeringIntent[];
  edges: EdgeIntent[];
  view: ViewCommand | null;
}

export interface InputFrame {
  steering: SteeringIntent[];
  throttle: boolean;
  brake: boolean;
  pause: boolean;
  reset: boolean;
  mirror: boolean;
  view: ViewCommand | null;
}

const MAX_CATCH_UP = 8;

export function createKeyboardState(): KeyboardState {
  return {
    left: { held: false, nextAt: null },
    right: { held: false, nextAt: null },
    throttle: false,
    brake: false,
    queued: [],
    edges: [],
    view: null,
  };
}

function pressHold(now: number, repeatMs: number): HoldState {
  return { held: true, nextAt: now + Math.max(repeatMs, 1) };
}

function releaseHold(): HoldState {
  return { held: false, nextAt: null };
}

/** Lâche volant, accélérateur et frein. La file (`queued`, `edges`) est conservée. */
export function releaseAll(state: KeyboardState): KeyboardState {
  return {
    ...state,
    left: releaseHold(),
    right: releaseHold(),
    throttle: false,
    brake: false,
  };
}

export function reduceKey(state: KeyboardState, event: KeyEvent, now: number, repeatMs: number): KeyboardState {
  if (event.repeat || event.typing) return state;

  if (event.type === 'keydown' && event.code === 'ArrowLeft') {
    if (state.left.held) return state;
    return { ...state, left: pressHold(now, repeatMs), queued: [...state.queued, 'steerLeft'] };
  }
  if (event.type === 'keydown' && event.code === 'ArrowRight') {
    if (state.right.held) return state;
    return { ...state, right: pressHold(now, repeatMs), queued: [...state.queued, 'steerRight'] };
  }
  if (event.type === 'keydown' && event.code === 'KeyC') {
    return { ...state, queued: [...state.queued, 'center'] };
  }
  if (event.type === 'keydown' && event.code === 'ArrowUp') {
    return { ...state, throttle: true };
  }
  if (event.type === 'keydown' && event.code === 'ArrowDown') {
    return { ...state, brake: true };
  }
  if (event.type === 'keydown' && event.code === 'Space') {
    return { ...state, edges: [...state.edges, 'pause'] };
  }
  if (event.type === 'keydown' && event.code === 'KeyR') {
    return { ...state, edges: [...state.edges, 'reset'] };
  }
  if (event.type === 'keydown' && event.code === 'KeyM') {
    return { ...state, edges: [...state.edges, 'mirror'] };
  }
  if (event.type === 'keydown' && event.code === 'KeyV') {
    return { ...state, view: 'next' };
  }
  if (event.type === 'keydown' && event.code === 'Digit1') {
    return { ...state, view: 'top' };
  }
  if (event.type === 'keydown' && event.code === 'Digit2') {
    return { ...state, view: 'cockpit' };
  }
  if (event.type === 'keydown' && event.code === 'Digit3') {
    return { ...state, view: 'chase' };
  }
  if (event.type === 'keyup' && event.code === 'ArrowLeft') {
    return { ...state, left: releaseHold() };
  }
  if (event.type === 'keyup' && event.code === 'ArrowRight') {
    return { ...state, right: releaseHold() };
  }
  if (event.type === 'keyup' && event.code === 'ArrowUp') {
    return { ...state, throttle: false };
  }
  if (event.type === 'keyup' && event.code === 'ArrowDown') {
    return { ...state, brake: false };
  }
  return state;
}

function pollHold(hold: HoldState, now: number, repeatMs: number): { hold: HoldState; steps: number } {
  if (!hold.held || hold.nextAt === null) return { hold, steps: 0 };
  const interval = Math.max(repeatMs, 1);
  let nextAt = hold.nextAt;
  let steps = 0;
  while (now >= nextAt && steps < MAX_CATCH_UP) {
    steps += 1;
    nextAt += interval;
  }
  if (steps === MAX_CATCH_UP && now >= nextAt) nextAt = now + interval;
  return { hold: { held: true, nextAt }, steps };
}

export function consumeKeyboard(
  state: KeyboardState,
  now: number,
  repeatMs: number,
): { state: KeyboardState; frame: InputFrame } {
  const steering = [...state.queued];
  const left = pollHold(state.left, now, repeatMs);
  const right = pollHold(state.right, now, repeatMs);
  for (let i = 0; i < left.steps; i++) steering.push('steerLeft');
  for (let i = 0; i < right.steps; i++) steering.push('steerRight');
  const pauseEdges = state.edges.filter((edge) => edge === 'pause').length;
  const mirrorEdges = state.edges.filter((edge) => edge === 'mirror').length;
  return {
    state: {
      left: left.hold,
      right: right.hold,
      throttle: state.throttle,
      brake: state.brake,
      queued: [],
      edges: [],
      view: null,
    },
    frame: {
      steering,
      throttle: state.throttle,
      brake: state.brake,
      pause: pauseEdges % 2 === 1,
      reset: state.edges.includes('reset'),
      mirror: mirrorEdges % 2 === 1,
      view: state.view,
    },
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
}

const CAPTURED = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyC',
  'KeyR',
  'KeyM',
  'KeyV',
  'Digit1',
  'Digit2',
  'Digit3',
  'Space',
]);

export interface KeyboardController {
  consume(now: number): InputFrame;
  isSteerHeld(): boolean;
  dispose(): void;
}

export function attachKeyboard(target: EventTarget, getRepeatMs: () => number): KeyboardController {
  let state = createKeyboardState();

  const onKeyDown = (event: Event) => {
    if (!(event instanceof KeyboardEvent)) return;
    state = reduceKey(
      state,
      { type: 'keydown', code: event.code, repeat: event.repeat, typing: isTypingTarget(event.target) },
      performance.now(),
      getRepeatMs(),
    );
    if (!isTypingTarget(event.target) && CAPTURED.has(event.code)) event.preventDefault();
  };

  const onKeyUp = (event: Event) => {
    if (!(event instanceof KeyboardEvent)) return;
    state = reduceKey(
      state,
      { type: 'keyup', code: event.code, repeat: event.repeat, typing: isTypingTarget(event.target) },
      performance.now(),
      getRepeatMs(),
    );
  };

  const onBlur = () => {
    state = releaseAll(state);
  };

  const onVisibility = () => {
    if (document.hidden) state = releaseAll(state);
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    consume(now: number) {
      const result = consumeKeyboard(state, now, getRepeatMs());
      state = result.state;
      return result.frame;
    },
    isSteerHeld() {
      return state.left.held || state.right.held;
    },
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
