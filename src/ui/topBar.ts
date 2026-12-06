import './topBar.css';

export interface TopDock {
  element: HTMLElement;
  addGroup(label: string): HTMLElement;
  destroy(): void;
}

/** Barre unique en haut : un groupe « Vue », un groupe « Exercice ». */
export function createTopDock(parent: HTMLElement): TopDock {
  const element = document.createElement('div');
  element.className = 'top-dock';
  const bar = document.createElement('div');
  bar.className = 'top-bar';
  element.append(bar);
  parent.append(element);

  return {
    element,
    addGroup(label) {
      const group = document.createElement('div');
      group.className = 'top-bar__group';
      const title = document.createElement('span');
      title.className = 'top-bar__label';
      title.textContent = label;
      const slot = document.createElement('div');
      slot.className = 'top-bar__slot';
      group.append(title, slot);
      bar.append(group);
      return slot;
    },
    destroy() {
      element.remove();
    },
  };
}
