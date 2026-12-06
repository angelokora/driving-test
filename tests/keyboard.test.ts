import { describe, expect, it } from 'vitest';
import { consumeKeyboard, createKeyboardState, reduceKey, releaseAll, type KeyEvent } from '../src/input/keyboard';

const repeatMs = 150;

function key(partial: Pick<KeyEvent, 'type' | 'code'> & Partial<KeyEvent>): KeyEvent {
  return { repeat: false, typing: false, ...partial };
}

describe('clavier du volant', () => {
  it('un appui à droite produit une intention, pas deux si le système répète', () => {
    let state = createKeyboardState();
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowRight' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowRight', repeat: true }), 30, repeatMs);
    const consumed = consumeKeyboard(state, 30, repeatMs);
    expect(consumed.frame.steering).toEqual(['steerRight']);
  });

  it('maintenir la touche donne un pas toutes les 150 ms', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowRight' }), 0, repeatMs);
    let consumed = consumeKeyboard(state, 0, repeatMs);
    expect(consumed.frame.steering).toEqual(['steerRight']);

    consumed = consumeKeyboard(consumed.state, 149, repeatMs);
    expect(consumed.frame.steering).toEqual([]);

    consumed = consumeKeyboard(consumed.state, 150, repeatMs);
    expect(consumed.frame.steering).toEqual(['steerRight']);

    consumed = consumeKeyboard(consumed.state, 450, repeatMs);
    expect(consumed.frame.steering).toEqual(['steerRight', 'steerRight']);
  });

  it('relâcher arrête les pas', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowLeft' }), 0, repeatMs);
    state = consumeKeyboard(state, 0, repeatMs).state;
    state = reduceKey(state, key({ type: 'keyup', code: 'ArrowLeft' }), 160, repeatMs);
    expect(consumeKeyboard(state, 1000, repeatMs).frame.steering).toEqual([]);
  });

  it('C remet droit une seule fois, même si la touche reste enfoncée', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyC' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyC', repeat: true }), 40, repeatMs);
    let consumed = consumeKeyboard(state, 40, repeatMs);
    expect(consumed.frame.steering).toEqual(['center']);
    consumed = consumeKeyboard(consumed.state, 400, repeatMs);
    expect(consumed.frame.steering).toEqual([]);
  });

  it('ignore les touches quand on écrit dans un champ', () => {
    const state = reduceKey(
      createKeyboardState(),
      key({ type: 'keydown', code: 'ArrowRight', typing: true }),
      0,
      repeatMs,
    );
    expect(consumeKeyboard(state, 0, repeatMs).frame.steering).toEqual([]);
  });

  it('↑ et ↓ restent actifs tant que la touche est tenue', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowUp' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowUp', repeat: true }), 40, repeatMs);
    let consumed = consumeKeyboard(state, 40, repeatMs);
    expect(consumed.frame.throttle).toBe(true);
    expect(consumed.frame.brake).toBe(false);

    state = reduceKey(consumed.state, key({ type: 'keyup', code: 'ArrowUp' }), 80, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowDown' }), 80, repeatMs);
    consumed = consumeKeyboard(state, 80, repeatMs);
    expect(consumed.frame.throttle).toBe(false);
    expect(consumed.frame.brake).toBe(true);
  });

  it('Espace et R sont des fronts, ignorés quand le système répète', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'Space' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'Space', repeat: true }), 20, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyR' }), 20, repeatMs);
    const consumed = consumeKeyboard(state, 20, repeatMs);
    expect(consumed.frame.pause).toBe(true);
    expect(consumed.frame.reset).toBe(true);
    expect(consumed.frame.mirror).toBe(false);
    expect(consumeKeyboard(consumed.state, 40, repeatMs).frame.pause).toBe(false);
  });

  it('releaseAll lâche les touches tenues et garde la file', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowLeft' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowRight' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowUp' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'ArrowDown' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'Space' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyC' }), 0, repeatMs);

    const released = releaseAll(state);
    expect(released.left.held).toBe(false);
    expect(released.right.held).toBe(false);
    expect(released.throttle).toBe(false);
    expect(released.brake).toBe(false);
    expect(released.queued).toEqual(['steerLeft', 'steerRight', 'center']);
    expect(released.edges).toEqual(['pause']);

    const consumed = consumeKeyboard(released, 5000, repeatMs);
    expect(consumed.frame.steering).toEqual(['steerLeft', 'steerRight', 'center']);
    expect(consumed.frame.throttle).toBe(false);
    expect(consumed.frame.brake).toBe(false);
    expect(consumed.frame.pause).toBe(true);
  });

  it('V, 1, 2 et 3 choisissent la vue, sans se répéter', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyV' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyV', repeat: true }), 10, repeatMs);
    let consumed = consumeKeyboard(state, 10, repeatMs);
    expect(consumed.frame.view).toBe('next');
    expect(consumeKeyboard(consumed.state, 20, repeatMs).frame.view).toBeNull();

    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'Digit1' }), 0, repeatMs);
    expect(consumeKeyboard(state, 0, repeatMs).frame.view).toBe('top');
    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'Digit2' }), 0, repeatMs);
    expect(consumeKeyboard(state, 0, repeatMs).frame.view).toBe('cockpit');
    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'Digit3' }), 0, repeatMs);
    expect(consumeKeyboard(state, 0, repeatMs).frame.view).toBe('chase');

    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'Digit1', typing: true }), 0, repeatMs);
    expect(consumeKeyboard(state, 0, repeatMs).frame.view).toBeNull();
  });

  it('M affiche le rétroviseur, R replace la voiture', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyM' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyM', repeat: true }), 10, repeatMs);
    const consumed = consumeKeyboard(state, 10, repeatMs);
    expect(consumed.frame.mirror).toBe(true);
    expect(consumed.frame.reset).toBe(false);
    expect(consumeKeyboard(consumed.state, 20, repeatMs).frame.mirror).toBe(false);

    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyR' }), 0, repeatMs);
    const reset = consumeKeyboard(state, 0, repeatMs);
    expect(reset.frame.reset).toBe(true);
    expect(reset.frame.mirror).toBe(false);

    state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyM', typing: true }), 0, repeatMs);
    expect(consumeKeyboard(state, 0, repeatMs).frame.mirror).toBe(false);
  });
});
