import { describe, expect, it } from 'vitest';
import {
  accumulatePointerAngle,
  attachPointerSteering,
  wrapToHalfTurn,
} from '../src/input/pointerSteering';

function offset(degrees: number, distance = 40): { dx: number; dy: number } {
  const rad = (degrees * Math.PI) / 180;
  return { dx: Math.sin(rad) * distance, dy: -Math.cos(rad) * distance };
}

class FakeWheel {
  style = { touchAction: '' };
  captured: number | null = null;
  private listeners = new Map<string, (event: PointerEvent) => void>();

  addEventListener(type: string, listener: (event: PointerEvent) => void): void {
    this.listeners.set(type, listener);
  }

  removeEventListener(type: string): void {
    this.listeners.delete(type);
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

  getBoundingClientRect(): DOMRect {
    return {
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON() {
        return {};
      },
    };
  }

  dispatch(type: string, clientX: number, clientY: number, pointerId = 1): void {
    this.listeners.get(type)?.({
      pointerId,
      clientX,
      clientY,
      preventDefault() {},
    } as PointerEvent);
  }
}

describe('cumul d’angle du pointeur', () => {
  it('passe de 179° à −179° par un petit pas horaire', () => {
    const previous = (179 * Math.PI) / 180;
    const next = (-179 * Math.PI) / 180;
    expect(wrapToHalfTurn(next - previous)).toBeCloseTo((2 * Math.PI) / 180, 5);

    const origin = offset(179);
    const armed = accumulatePointerAngle(null, origin.dx, origin.dy, 42);
    const moved = offset(-179);
    const step = accumulatePointerAngle(armed.angle, moved.dx, moved.dy, 42);
    expect(step.deltaTurns).toBeGreaterThan(0);
    expect(step.deltaTurns).toBeCloseTo(2 / 360, 4);
  });

  it('compte un quart de tour horaire comme +0,25 et le sens inverse comme −0,25', () => {
    const top = accumulatePointerAngle(null, 0, -40, 42);
    expect(accumulatePointerAngle(top.angle, 40, 0, 42).deltaTurns).toBeCloseTo(0.25, 5);
    expect(accumulatePointerAngle(top.angle, -40, 0, 42).deltaTurns).toBeCloseTo(-0.25, 5);
  });

  it('ignore le centre : moins de 20 % du rayon ne tourne pas le volant', () => {
    const armed = accumulatePointerAngle(null, 40, 0, 42);
    const dead = accumulatePointerAngle(armed.angle, 2, 0, 42);
    expect(42 * 0.2).toBeGreaterThan(2);
    expect(dead.deltaTurns).toBe(0);
    expect(dead.angle).toBeNull();
    expect(accumulatePointerAngle(dead.angle, 0, -40, 42).deltaTurns).toBe(0);
  });

  it('capture le pointeur et n’ajoute rien au relâchement', () => {
    const wheel = new FakeWheel();
    const deltas: number[] = [];
    const steering = attachPointerSteering(wheel as unknown as SVGSVGElement, (delta) => {
      deltas.push(delta);
    });
    expect(wheel.style.touchAction).toBe('none');

    const start = offset(179);
    const end = offset(-179);
    wheel.dispatch('pointerdown', 50 + start.dx, 50 + start.dy);
    expect(wheel.captured).toBe(1);
    expect(steering.isDragging()).toBe(true);
    expect(deltas).toHaveLength(0);

    wheel.dispatch('pointermove', 50 + end.dx, 50 + end.dy);
    expect(deltas).toHaveLength(1);
    expect(deltas[0]).toBeCloseTo(2 / 360, 4);

    wheel.dispatch('pointerdown', 90, 50, 2);
    expect(wheel.captured).toBe(1);

    wheel.dispatch('pointerup', 50 + end.dx, 50 + end.dy);
    expect(steering.isDragging()).toBe(false);
    expect(deltas).toHaveLength(1);

    wheel.dispatch('pointerdown', 50, 10);
    wheel.dispatch('pointermove', 52, 50);
    expect(deltas).toHaveLength(1);
    steering.destroy();
  });
});
