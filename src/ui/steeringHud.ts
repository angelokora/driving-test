import { formatBias, formatRoadLine, formatWheelLine, shouldShowBias } from './format';
import './steeringHud.css';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface SteeringHudState {
  wheelTurns: number;
  roadWheelAngle: number;
  atLimit: 'left' | 'right' | null;
  biasTurns: number;
  showBias: boolean;
  exerciseHidesBias: boolean;
}

export interface SteeringHud {
  element: HTMLElement;
  /** Zone de glisser prévue pour le volant à la souris (#14). */
  wheelElement: SVGSVGElement;
  update(state: SteeringHudState): void;
  destroy(): void;
}

function svgEl<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

export function createSteeringHud(parent: HTMLElement): SteeringHud {
  const element = document.createElement('div');
  element.className = 'steering-hud';

  const wheelElement = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  wheelElement.classList.add('steering-hud__wheel');
  wheelElement.append(
    svgEl('circle', { cx: '50', cy: '50', r: '42', fill: 'none', stroke: 'currentColor', 'stroke-width': '8' }),
    svgEl('circle', { cx: '50', cy: '50', r: '8', fill: 'currentColor' }),
    svgEl('line', { x1: '50', y1: '50', x2: '50', y2: '18', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }),
    svgEl('line', { x1: '50', y1: '50', x2: '22', y2: '66', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }),
    svgEl('line', { x1: '50', y1: '50', x2: '78', y2: '66', stroke: 'currentColor', 'stroke-width': '6', 'stroke-linecap': 'round' }),
  );
  const marker = svgEl('rect', { x: '46', y: '6', width: '8', height: '14', rx: '2' });
  marker.classList.add('steering-hud__marker');
  wheelElement.append(marker);

  const turns = document.createElement('p');
  turns.className = 'steering-hud__turns';
  const road = document.createElement('p');
  road.className = 'steering-hud__road';
  const bias = document.createElement('p');
  bias.className = 'steering-hud__bias';
  bias.hidden = true;

  element.append(wheelElement, turns, road, bias);
  parent.append(element);

  return {
    element,
    wheelElement,
    update(state) {
      wheelElement.style.transform = `rotate(${state.wheelTurns * 360}deg)`;
      turns.textContent = formatWheelLine(state.wheelTurns, state.atLimit);
      road.textContent = formatRoadLine(state.roadWheelAngle);
      turns.classList.toggle('is-right', state.wheelTurns > 0 && !state.atLimit);
      turns.classList.toggle('is-left', state.wheelTurns < 0 && !state.atLimit);
      element.classList.toggle('is-limit', state.atLimit !== null);
      const visible = shouldShowBias(state.showBias, state.exerciseHidesBias);
      bias.hidden = !visible;
      if (visible) bias.textContent = formatBias(state.biasTurns);
    },
    destroy() {
      element.remove();
    },
  };
}
