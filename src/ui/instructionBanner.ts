import './instructionBanner.css';

export interface InstructionContent {
  text: string;
  /** « Consigne 3 / 10 », ou rien. */
  progress: string | null;
  success: boolean;
  /** La consigne en cours est plus grande que l’intro et le résultat. */
  prominent: boolean;
}

export interface InstructionBanner {
  set(content: InstructionContent | null): void;
  destroy(): void;
}

export function formatCueProgress(step: number, total: number): string {
  return `Consigne ${step} / ${total}`;
}

/** Consigne centrée en haut, réutilisée par chaque exercice. */
export function createInstructionBanner(parent: HTMLElement): InstructionBanner {
  const element = document.createElement('section');
  element.className = 'instruction-banner';
  element.hidden = true;

  const progress = document.createElement('p');
  progress.className = 'instruction-banner__progress';
  const text = document.createElement('p');
  text.className = 'instruction-banner__text';
  element.append(progress, text);
  parent.append(element);

  return {
    set(content) {
      if (!content) {
        element.hidden = true;
        return;
      }
      element.hidden = false;
      text.textContent = content.text;
      text.classList.toggle('is-prominent', content.prominent);
      text.classList.toggle('is-success', content.success);
      progress.hidden = content.progress === null;
      progress.textContent = content.progress ?? '';
    },
    destroy() {
      element.remove();
    },
  };
}
