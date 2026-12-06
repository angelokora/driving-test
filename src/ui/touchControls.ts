import './touchControls.css';

/** Mêmes niveaux que ↑ et ↓ : vrai tant que le bouton est maintenu. */
export interface PedalInput {
  throttle: boolean;
  brake: boolean;
}

export interface TouchControls {
  destroy(): void;
}

/**
 * « Avancer » et « Freiner / reculer », seulement si l'écran est tactile
 * (`matchMedia('(pointer: coarse)')`).
 */
export function createTouchControls(parent: HTMLElement, pedals: PedalInput, coarse: boolean): TouchControls {
  if (!coarse) return { destroy() {} };

  const bar = document.createElement('div');
  bar.className = 'touch-controls';

  const throttle = pedalButton('Avancer', (held) => {
    pedals.throttle = held;
  });
  const brake = pedalButton('Freiner / reculer', (held) => {
    pedals.brake = held;
  });
  bar.append(throttle, brake);
  parent.append(bar);

  return {
    destroy() {
      pedals.throttle = false;
      pedals.brake = false;
      bar.remove();
    },
  };
}

function pedalButton(label: string, setHeld: (held: boolean) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'touch-controls__button';
  button.textContent = label;

  const hold = (event: PointerEvent): void => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setHeld(true);
  };
  const release = (event: PointerEvent): void => {
    if (!button.hasPointerCapture(event.pointerId)) {
      setHeld(false);
      return;
    }
    button.releasePointerCapture(event.pointerId);
    setHeld(false);
  };

  button.addEventListener('pointerdown', hold);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  return button;
}
