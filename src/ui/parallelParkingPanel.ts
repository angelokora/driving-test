import type { ParallelParking } from '../exercises/parallelParking';
import type { InstructionBanner } from './instructionBanner';
import './exercise.css';

export const PARKING_INTRO =
  'Garez la voiture en marche arrière dans la place, entre les deux voitures. Les quatre coins doivent être dedans, à moins de 5° du trottoir, à l’arrêt, sans contact.';

const PLAY_TEXT = 'Reculez dans la place. Un contact arrête la voiture.';

export interface ParallelParkingPanel {
  open(exercise: ParallelParking): void;
  dismiss(): void;
  close(): void;
  sync(): void;
  exercise(): ParallelParking | null;
  /** L’aide affiche la place et force la trajectoire prévue. */
  showGuide(): boolean;
  destroy(): void;
}

export function createParallelParkingPanel(
  parent: HTMLElement,
  banner: InstructionBanner,
  onClose: (phase: 'intro' | 'play' | 'result') => void,
): ParallelParkingPanel {
  const panel = document.createElement('section');
  panel.className = 'exercise-panel';
  panel.hidden = true;

  const guideLabel = document.createElement('label');
  guideLabel.className = 'exercise-panel__voice';
  const guideBox = document.createElement('input');
  guideBox.type = 'checkbox';
  const guideText = document.createElement('span');
  guideText.textContent = 'Montrer la place';
  guideLabel.append(guideBox, guideText);

  const actions = document.createElement('div');
  actions.className = 'exercise-panel__actions';
  const startButton = actionButton('Commencer');
  const continueButton = actionButton('Continuer');
  const restartButton = actionButton('Recommencer');
  const backButton = actionButton('Retour');
  actions.append(startButton, continueButton, restartButton, backButton);
  panel.append(guideLabel, actions);
  parent.append(panel);

  let exercise: ParallelParking | null = null;
  let mode: 'intro' | 'play' | 'result' = 'intro';

  startButton.addEventListener('click', () => begin());
  restartButton.addEventListener('click', () => begin());
  continueButton.addEventListener('click', () => exercise?.continue());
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
    continueButton.hidden = mode !== 'play' || snap?.blocked !== true;
    restartButton.hidden = mode === 'intro';
    if (mode === 'intro') {
      banner.set({ text: PARKING_INTRO, progress: null, success: false, prominent: false });
    } else if (mode === 'result') {
      banner.set({
        text: snap?.result?.lines.join('\n') ?? '',
        progress: null,
        success: true,
        prominent: false,
      });
    } else {
      banner.set({
        text: snap?.blocked ? 'Contact' : PLAY_TEXT,
        progress: null,
        success: false,
        prominent: true,
      });
    }
  }

  function open(next: ParallelParking): void {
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
    banner.set(null);
    panel.hidden = true;
  }

  function close(): void {
    if (panel.hidden && !exercise) return;
    const phase = exercise?.snapshot().phase ?? 'intro';
    dismiss();
    onClose(phase);
  }

  return {
    open,
    dismiss,
    close,
    sync() {
      if (!exercise || mode === 'intro') return;
      if (exercise.snapshot().phase === 'result') mode = 'result';
      render();
    },
    exercise: () => exercise,
    showGuide: () => panel.hidden === false && guideBox.checked && mode !== 'intro',
    destroy() {
      exercise?.stop();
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
