import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTouchControls, type PedalInput } from '../src/ui/touchControls';

class FakeNode {
  className = '';
  type = '';
  textContent: string | null = null;
  children: FakeNode[] = [];
  private listeners = new Map<string, (event: PointerEvent) => void>();
  private captured: number | null = null;

  append(...nodes: FakeNode[]): void {
    for (const node of nodes) this.children.push(node);
  }

  addEventListener(type: string, listener: (event: PointerEvent) => void): void {
    this.listeners.set(type, listener);
  }

  setPointerCapture(pointerId: number): void {
    this.captured = pointerId;
  }

  releasePointerCapture(pointerId: number): void {
    if (this.captured === pointerId) this.captured = null;
  }

  hasPointerCapture(pointerId: number): boolean {
    return this.captured === pointerId;
  }

  remove(): void {
    this.removeFromParent?.();
  }

  removeFromParent: (() => void) | null = null;

  dispatch(type: string): void {
    this.listeners.get(type)?.({ pointerId: 1, preventDefault() {} } as PointerEvent);
  }
}

function installDocument(): FakeNode[] {
  const created: FakeNode[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      const node = new FakeNode();
      created.push(node);
      return node;
    },
  });
  return created;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('boutons tactiles', () => {
  it('n’affiche rien si le pointeur n’est pas grossier', () => {
    const parent = {
      append() {
        throw new Error('boutons affichés');
      },
    };
    const pedals: PedalInput = { throttle: false, brake: false };
    createTouchControls(parent as unknown as HTMLElement, pedals, false);
    expect(pedals).toEqual({ throttle: false, brake: false });
  });

  it('Avancer et Freiner / reculer tiennent les mêmes niveaux que les flèches', () => {
    const created = installDocument();
    const pedals: PedalInput = { throttle: false, brake: false };
    const children: FakeNode[] = [];
    const parent = {
      children,
      append(node: FakeNode) {
        node.removeFromParent = () => {
          const index = children.indexOf(node);
          if (index >= 0) children.splice(index, 1);
        };
        children.push(node);
      },
    };
    const controls = createTouchControls(parent as unknown as HTMLElement, pedals, true);

    expect(created.map((node) => node.textContent)).toEqual([null, 'Avancer', 'Freiner / reculer']);
    expect(children).toHaveLength(1);

    const throttle = created[1];
    const brake = created[2];
    if (!throttle || !brake) throw new Error('boutons manquants');

    throttle.dispatch('pointerdown');
    expect(pedals.throttle).toBe(true);
    expect(pedals.brake).toBe(false);
    throttle.dispatch('pointerup');
    expect(pedals.throttle).toBe(false);

    brake.dispatch('pointerdown');
    expect(pedals.brake).toBe(true);
    brake.dispatch('pointercancel');
    expect(pedals.brake).toBe(false);

    controls.destroy();
    expect(pedals).toEqual({ throttle: false, brake: false });
    expect(children).toHaveLength(0);
  });
});
