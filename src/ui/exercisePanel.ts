import type { InstructorDrill } from '../exercises/instructorDrill';
import { DRILL_LENGTH } from '../exercises/instructorDrill';
import type { ExerciseVehicleState } from '../exercises/exercise';
import { formatCueProgress, type InstructionBanner } from './instructionBanner';
import './exercise.css';

export const INSTRUCTOR_INTRO =
  'Tournez le volant comme le demande le moniteur. La consigne est réussie quand vous restez à moins de 0,05 tour de la cible pendant une seconde. Dix consignes, puis le résultat.';

export interface SpeechSink {
  available: boolean;
  speak(text: string): void;
  cancel(): void;
}

export function browserSpeech(): SpeechSink {
  const available = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  return {
    available,
    speak(text) {
      if (!available) return;
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'fr-FR';
      const french = speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith('fr'));
      if (french) utterance.voice = french;
      speechSynthesis.speak(utterance);
    },
    cancel() {
      if (available) speechSynthesis.cancel();
    },
  };
}

export interface ExercisePanel {
  open(drill: InstructorDrill): void;
  /** Ferme sans prévenir le menu (changement d’exercice). */
  dismiss(): void;
  close(): void;
  update(dt: number, state: ExerciseVehicleState): void;
  destroy(): void;
}

export function createExercisePanel(
  parent: HTMLElement,
  banner: InstructionBanner,
  speech: SpeechSink,
  onGhost: (turns: number | null) => void,
  onClose: () => void,
): ExercisePanel {
  const panel = document.createElement('section');
  panel.className = 'exercise-panel';
  panel.hidden = true;

  const voice = document.createElement('label');
  voice.className = 'exercise-panel__voice';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.disabled = !speech.available;
  checkbox.checked = speech.available;
  const voiceText = document.createElement('span');
  voiceText.textContent = 'Voix du moniteur';
  voice.append(checkbox, voiceText);

  const actions = document.createElement('div');
  actions.className = 'exercise-panel__actions';
  const startButton = actionButton('Commencer');
  const showButton = actionButton('Montrer');
  const restartButton = actionButton('Recommencer');
  const backButton = actionButton('Retour');
  actions.append(startButton, showButton, restartButton, backButton);
  panel.append(voice, actions);
  parent.append(panel);

  let drill: InstructorDrill | null = null;
  let mode: 'intro' | 'play' | 'result' = 'intro';
  let vehicle: ExerciseVehicleState = { wheelTurns: 0, maxTurns: 1.5 };
  let voiceOn = speech.available;
  let lastSpoken: string | null = null;

  checkbox.addEventListener('change', () => {
    voiceOn = checkbox.checked && speech.available;
    if (!voiceOn) {
      speech.cancel();
      lastSpoken = null;
      return;
    }
    const cue = drill?.snapshot().cueText;
    if (mode === 'play' && cue && !drill?.snapshot().success) {
      speech.speak(cue);
      lastSpoken = cue;
    }
  });

  startButton.addEventListener('click', () => begin());
  restartButton.addEventListener('click', () => begin());
  showButton.addEventListener('click', () => {
    if (!drill || mode !== 'play') return;
    drill.toggleGhost();
    publishGhost();
    showButton.classList.toggle('is-active', drill.snapshot().ghost);
  });
  backButton.addEventListener('click', () => close());

  function begin(): void {
    if (!drill) return;
    drill.start(vehicle);
    mode = 'play';
    lastSpoken = null;
    showButton.classList.toggle('is-active', false);
    render();
    speakCue();
  }

  function render(): void {
    const snap = drill?.snapshot();
    startButton.hidden = mode !== 'intro';
    showButton.hidden = mode !== 'play';
    restartButton.hidden = mode !== 'result';
    voice.hidden = mode === 'result';
    if (mode === 'intro') {
      banner.set({ text: INSTRUCTOR_INTRO, progress: null, success: false, prominent: false });
    } else if (mode === 'result') {
      banner.set({
        text: snap?.result?.lines.join('\n') ?? '',
        progress: null,
        success: false,
        prominent: false,
      });
    } else {
      banner.set({
        text: snap?.cueText ?? '',
        progress: formatCueProgress(snap?.step ?? 1, DRILL_LENGTH),
        success: snap?.success === true,
        prominent: true,
      });
    }
  }

  function publishGhost(): void {
    const snap = drill?.snapshot();
    onGhost(mode === 'play' && snap?.ghost && snap.target !== null ? snap.target : null);
  }

  function speakCue(): void {
    const snap = drill?.snapshot();
    const cue = snap?.cueText;
    if (!voiceOn || mode !== 'play' || !cue || snap?.success || cue === lastSpoken) return;
    speech.speak(cue);
    lastSpoken = cue;
  }

  function open(next: InstructorDrill): void {
    drill?.stop();
    speech.cancel();
    onGhost(null);
    drill = next;
    mode = 'intro';
    lastSpoken = null;
    showButton.classList.toggle('is-active', false);
    panel.hidden = false;
    render();
  }

  function dismiss(): void {
    drill?.stop();
    drill = null;
    speech.cancel();
    onGhost(null);
    banner.set(null);
    panel.hidden = true;
    mode = 'intro';
  }

  function close(): void {
    if (panel.hidden && !drill) return;
    dismiss();
    onClose();
  }

  return {
    open,
    dismiss,
    close,
    update(dt, state) {
      vehicle = state;
      if (!drill || mode !== 'play') return;
      drill.update(dt, state);
      const snap = drill.snapshot();
      if (snap.finished) {
        mode = 'result';
        speech.cancel();
        onGhost(null);
        render();
        return;
      }
      render();
      publishGhost();
      speakCue();
    },
    destroy() {
      drill?.stop();
      speech.cancel();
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
