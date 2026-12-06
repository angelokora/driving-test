import { describe, expect, it } from 'vitest';
import { consumeKeyboard, createKeyboardState, reduceKey, type KeyEvent } from '../src/input/keyboard';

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
    expect(consumed.intents).toEqual(['steerRight']);
  });

  it('maintenir la touche donne un pas toutes les 150 ms', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowRight' }), 0, repeatMs);
    let consumed = consumeKeyboard(state, 0, repeatMs);
    expect(consumed.intents).toEqual(['steerRight']);

    consumed = consumeKeyboard(consumed.state, 149, repeatMs);
    expect(consumed.intents).toEqual([]);

    consumed = consumeKeyboard(consumed.state, 150, repeatMs);
    expect(consumed.intents).toEqual(['steerRight']);

    consumed = consumeKeyboard(consumed.state, 450, repeatMs);
    expect(consumed.intents).toEqual(['steerRight', 'steerRight']);
  });

  it('relâcher arrête les pas', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'ArrowLeft' }), 0, repeatMs);
    state = consumeKeyboard(state, 0, repeatMs).state;
    state = reduceKey(state, key({ type: 'keyup', code: 'ArrowLeft' }), 160, repeatMs);
    expect(consumeKeyboard(state, 1000, repeatMs).intents).toEqual([]);
  });

  it('C remet droit une seule fois, même si la touche reste enfoncée', () => {
    let state = reduceKey(createKeyboardState(), key({ type: 'keydown', code: 'KeyC' }), 0, repeatMs);
    state = reduceKey(state, key({ type: 'keydown', code: 'KeyC', repeat: true }), 40, repeatMs);
    let consumed = consumeKeyboard(state, 40, repeatMs);
    expect(consumed.intents).toEqual(['center']);
    consumed = consumeKeyboard(consumed.state, 400, repeatMs);
    expect(consumed.intents).toEqual([]);
  });

  it('ignore les touches quand on écrit dans un champ', () => {
    const state = reduceKey(
      createKeyboardState(),
      key({ type: 'keydown', code: 'ArrowRight', typing: true }),
      0,
      repeatMs,
    );
    expect(consumeKeyboard(state, 0, repeatMs).intents).toEqual([]);
  });
});
