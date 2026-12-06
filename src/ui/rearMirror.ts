import './rearMirror.css';

export interface RearMirrorFrame {
  setVisible(visible: boolean): void;
  sync(): void;
  innerRect(): { x: number; y: number; width: number; height: number } | null;
  destroy(): void;
}

/** Cadre DOM aligné sur la zone où le canvas dessine le rétroviseur. */
export function createRearMirror(parent: HTMLElement, dock: HTMLElement): RearMirrorFrame {
  const element = document.createElement('div');
  element.className = 'rear-mirror';
  element.hidden = true;
  element.setAttribute('aria-hidden', 'true');
  parent.append(element);

  const sync = () => {
    const gap = space3();
    const bottom = dock.getBoundingClientRect().bottom;
    element.style.setProperty('--rear-mirror-top', `${bottom + gap}px`);
  };

  return {
    setVisible(visible: boolean) {
      element.hidden = !visible;
    },
    sync,
    innerRect() {
      if (element.hidden) return null;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const borderX = (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
      const borderY = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
      const width = box.width - borderX;
      const height = box.height - borderY;
      if (width < 2 || height < 2) return null;
      return {
        x: box.left + (parseFloat(style.borderLeftWidth) || 0),
        y: box.top + (parseFloat(style.borderTopWidth) || 0),
        width,
        height,
      };
    },
    destroy() {
      element.remove();
    },
  };
}

function space3(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--space-3');
  const gap = Number.parseFloat(raw);
  return Number.isFinite(gap) ? gap : 12;
}
