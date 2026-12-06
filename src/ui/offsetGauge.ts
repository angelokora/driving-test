import './offsetGauge.css';

/** Écart affiché de −2 m (gauche) à +2 m (droite). */
export const GAUGE_RANGE_M = 2;

/** 0 = gauche, 50 = centre, 100 = droite. */
export function gaugePercent(offsetMeters: number, range = GAUGE_RANGE_M): number {
  const clamped = Math.max(-range, Math.min(range, offsetMeters));
  return 50 + (clamped / range) * 50;
}

export interface OffsetGauge {
  set(offsetMeters: number | null): void;
  destroy(): void;
}

/** Jauge horizontale sous la consigne. Positif = droite. */
export function createOffsetGauge(parent: HTMLElement): OffsetGauge {
  const element = document.createElement('div');
  element.className = 'offset-gauge';
  element.hidden = true;

  const left = document.createElement('span');
  left.className = 'offset-gauge__side';
  left.textContent = 'Gauche';
  const track = document.createElement('div');
  track.className = 'offset-gauge__track';
  const center = document.createElement('div');
  center.className = 'offset-gauge__center';
  const marker = document.createElement('div');
  marker.className = 'offset-gauge__marker';
  track.append(center, marker);
  const right = document.createElement('span');
  right.className = 'offset-gauge__side';
  right.textContent = 'Droite';
  element.append(left, track, right);
  parent.append(element);

  return {
    set(offset) {
      if (offset === null) {
        element.hidden = true;
        return;
      }
      element.hidden = false;
      marker.style.left = `${gaugePercent(offset)}%`;
    },
    destroy() {
      element.remove();
    },
  };
}
