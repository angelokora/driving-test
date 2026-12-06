import type { SteeringIntent } from '../sim/steering';

/**
 * Clavier → intentions. La répétition est la nôtre (`repeatMs`) :
 * les `event.repeat` du système sont ignorés.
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

export interface KeyboardState {
  left: HoldState;
  right: HoldState;
  queued: SteeringIntent[];
}

const MAX_CATCH_UP = 8;

export function createKeyboardState(): KeyboardState {
  return {
    left: { held: false, nextAt: null },
    right: { held: false, nextAt: null },
    queued: [],
  };
}

function pressHold(now: number, repeatMs: number): HoldState {
  return { held: true, nextAt: now + Math.max(repeatMs, 1) };
}

function releaseHold(): HoldState {
  return { held: false, nextAt: null };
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
  if (event.type === 'keyup' && event.code === 'ArrowLeft') {
    return { ...state, left: releaseHold() };
  }
  if (event.type === 'keyup' && event.code === 'ArrowRight') {
    return { ...state, right: releaseHold() };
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
): { state: KeyboardState; intents: SteeringIntent[] } {
  const intents = [...state.queued];
  const left = pollHold(state.left, now, repeatMs);
  const right = pollHold(state.right, now, repeatMs);
  for (let i = 0; i < left.steps; i++) intents.push('steerLeft');
  for (let i = 0; i < right.steps; i++) intents.push('steerRight');
  return {
    state: { left: left.hold, right: right.hold, queued: [] },
    intents,
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
}

const CAPTURED = new Set(['ArrowLeft', 'ArrowRight', 'KeyC']);

export interface KeyboardController {
  consume(now: number): SteeringIntent[];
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

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);

  return {
    consume(now: number) {
      const result = consumeKeyboard(state, now, getRepeatMs());
      state = result.state;
      return result.intents;
    },
    isSteerHeld() {
      return state.left.held || state.right.held;
    },
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
    },
  };
}
