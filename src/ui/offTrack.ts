import './status.css';

export interface OffTrackIndicator {
  update(offTrack: boolean): void;
  destroy(): void;
}

export function createOffTrackIndicator(parent: HTMLElement): OffTrackIndicator {
  const element = document.createElement('p');
  element.className = 'off-track';
  element.textContent = 'Hors piste';
  element.hidden = true;
  parent.appendChild(element);
  return {
    update(offTrack: boolean) {
      element.hidden = !offTrack;
    },
    destroy() {
      element.remove();
    },
  };
}

export function showWebGLError(parent: HTMLElement): void {
  const element = document.createElement('p');
  element.className = 'webgl-error';
  element.textContent = "WebGL n'est pas disponible sur cet appareil.";
  parent.appendChild(element);
}
