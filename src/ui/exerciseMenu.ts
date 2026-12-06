import './exercise.css';

export type ExerciseChoice = 'free' | 'instructor' | 'straight' | 'parking';

export interface ExerciseMenu {
  setActive(choice: ExerciseChoice): void;
  destroy(): void;
}

const CHOICES: { id: ExerciseChoice; label: string; description: string }[] = [
  { id: 'free', label: 'Conduite libre', description: 'Conduite libre' },
  { id: 'instructor', label: 'Consignes', description: 'Consignes du moniteur' },
  { id: 'straight', label: 'Tout droit', description: 'Trouver le vrai tout droit' },
  { id: 'parking', label: 'Créneau', description: 'Créneau' },
];

export function createExerciseMenu(parent: HTMLElement, onSelect: (choice: ExerciseChoice) => void): ExerciseMenu {
  const menu = document.createElement('div');
  menu.className = 'exercise-menu';
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Exercice');

  const buttons = new Map<ExerciseChoice, HTMLButtonElement>();
  for (const choice of CHOICES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'exercise-menu__button';
    button.textContent = choice.label;
    button.setAttribute('aria-label', choice.description);
    button.title = choice.description;
    button.addEventListener('click', () => {
      setActive(choice.id);
      onSelect(choice.id);
    });
    menu.append(button);
    buttons.set(choice.id, button);
  }

  parent.append(menu);

  function setActive(choice: ExerciseChoice): void {
    for (const [id, button] of buttons) button.classList.toggle('is-active', id === choice);
  }

  setActive('free');

  return {
    setActive,
    destroy() {
      menu.remove();
    },
  };
}
