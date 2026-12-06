import type { ViewId } from '../cameras/views';
import './viewMenu.css';

const VIEWS: { id: ViewId; label: string }[] = [
  { id: 'top', label: 'Dessus' },
  { id: 'cockpit', label: 'Habitacle' },
  { id: 'chase', label: 'Arrière' },
];

export interface ViewMenu {
  setActive(view: ViewId): void;
  destroy(): void;
}

export function createViewMenu(parent: HTMLElement, onSelect: (view: ViewId) => void): ViewMenu {
  const menu = document.createElement('div');
  menu.className = 'view-menu';
  const buttons = new Map<ViewId, HTMLButtonElement>();
  for (const view of VIEWS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'view-menu__button';
    button.textContent = view.label;
    button.addEventListener('click', () => onSelect(view.id));
    menu.appendChild(button);
    buttons.set(view.id, button);
  }
  parent.appendChild(menu);
  return {
    setActive(view) {
      for (const [id, button] of buttons) button.classList.toggle('is-active', id === view);
    },
    destroy() {
      menu.remove();
    },
  };
}
