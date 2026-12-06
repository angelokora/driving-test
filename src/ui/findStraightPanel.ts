import type { FindStraight } from '../exercises/findStraight';
import type { InstructionBanner } from './instructionBanner';
import { createOffsetGauge, type OffsetGauge } from './offsetGauge';
import './exercise.css';

export const STRAIGHT_INTRO =
  'La voiture tire d’un côté, sans vous le dire. Trouvez le volant qui la fait aller droit. Elle roule seule à 15 km/h sur la ligne droite.';

const PLAY_TEXT = 'Restez à moins de 0,5 m de l’axe pendant 5 secondes.';

export interface FindStraightPanel {
  open(exercise: FindStraight): void;
  dismiss(): void;
  close(): void;
  /** Rafraîchit la consigne. Le temps est avancé par la simulation. */
  sync(): void;
  exercise(): FindStraight | null;
  destroy(): void;
}

export function createFindStraightPanel(
  parent: HTMLElement,
  banner: InstructionBanner,
  onClose: () => void,
): FindStraightPanel {
  const panel = document.createElement('section');
  panel.className = 'exercise-panel';
  panel.hidden = true;
  const gauge: OffsetGauge = createOffsetGauge(panel);
  const actions = document.createElement('div');
  actions.className = 'exercise-panel__actions';
  const startButton = actionButton('Commencer');
  const restartButton = actionButton('Recommencer');
  const backButton = actionButton('Retour');
  actions.append(startButton, restartButton, backButton);
  panel.append(actions);
  parent.append(panel);

  let exercise: FindStraight | null = null;
  let mode: 'intro' | 'play' | 'result' = 'intro';

  startButton.addEventListener('click', () => begin());
  restartButton.addEventListener('click', () => begin());
  backButton.addEventListener('click', () => close());

  function begin(): void {
    if (!exercise) return;
    exercise.start({ wheelTurns: 0, maxTurns: 1.5 });
    mode = 'play';
    render();
  }

  function render(): void {
    const snap = exercise?.snapshot();
    startButton.hidden = mode !== 'intro';
    restartButton.hidden = mode !== 'result';
    gauge.set(mode === 'play' ? (snap?.lateral ?? 0) : null);
    if (mode === 'intro') {
      banner.set({ text: STRAIGHT_INTRO, progress: null, success: false, prominent: false });
    } else if (mode === 'result') {
      banner.set({
        text: snap?.result?.lines.join('\n') ?? '',
        progress: null,
        success: true,
        prominent: false,
      });
    } else {
      const progress = snap?.notice === 'hors-piste'
        ? 'Hors piste'
        : snap?.notice === 'fin-de-ligne'
          ? 'Fin de la ligne droite'
          : `Essai ${snap?.attempts ?? 1}`;
      banner.set({ text: PLAY_TEXT, progress, success: false, prominent: true });
    }
  }

  function open(next: FindStraight): void {
    exercise?.stop();
    exercise = next;
    mode = 'intro';
    panel.hidden = false;
    render();
  }

  function dismiss(): void {
    exercise?.stop();
    exercise = null;
    mode = 'intro';
    gauge.set(null);
    banner.set(null);
    panel.hidden = true;
  }

  function close(): void {
    if (panel.hidden && !exercise) return;
    dismiss();
    onClose();
  }

  return {
    open,
    dismiss,
    close,
    sync() {
      if (!exercise || mode === 'intro') return;
      const snap = exercise.snapshot();
      if (snap.phase === 'result') mode = 'result';
      render();
    },
    exercise: () => exercise,
    destroy() {
      exercise?.stop();
      gauge.destroy();
      panel.remove();
    },
  };
}

function actionButton(label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'exercise-panel__button';
  button.textContent = label;
  return button;
}
