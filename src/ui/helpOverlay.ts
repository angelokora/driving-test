import type { KeyValueStore } from '../config/settings';
import './helpOverlay.css';

export const HELP_DISMISSED_KEY = 'driving-test.help-dismissed';

export const HELP_TEXT =
  '← → tournent le volant, ↑ avance, ↓ freine puis recule, C remet droit, V change de vue, M affiche le rétroviseur.';

export function helpIsDismissed(stored: string | null): boolean {
  return stored === '1';
}

export interface HelpOverlay {
  destroy(): void;
}

/** Encart du premier lancement. Une fois fermé, il ne revient pas. */
export function createHelpOverlay(parent: HTMLElement, storage: KeyValueStore): HelpOverlay {
  let stored: string | null = null;
  try {
    stored = storage.getItem(HELP_DISMISSED_KEY);
  } catch {
    stored = null;
  }
  if (helpIsDismissed(stored)) return { destroy() {} };

  const element = document.createElement('aside');
  element.className = 'help-overlay';
  const title = document.createElement('p');
  title.className = 'help-overlay__title';
  title.textContent = 'Comment jouer';
  const text = document.createElement('p');
  text.className = 'help-overlay__text';
  text.textContent = HELP_TEXT;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'help-overlay__close';
  close.textContent = 'Fermer';
  close.addEventListener('click', () => {
    try {
      storage.setItem(HELP_DISMISSED_KEY, '1');
    } catch {
      // le navigateur peut refuser le stockage : on ferme quand même
    }
    element.remove();
  });
  element.append(title, text, close);
  parent.append(element);

  return {
    destroy() {
      element.remove();
    },
  };
}
