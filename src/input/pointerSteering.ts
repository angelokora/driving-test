/**
 * Glisser autour du volant HUD. Positif = sens horaire = droite.
 * La zone morte et le cumul d'angle sont purs : pas de DOM.
 */

const TAU = Math.PI * 2;

/** Sous cette fraction du rayon, l'angle est instable et le mouvement est ignoré. */
export const POINTER_DEAD_ZONE = 0.2;
/** Le cercle du volant HUD occupe 42 % de la boîte (viewBox 100, rayon 42). */
export const HUD_WHEEL_RADIUS_RATIO = 0.42;

export interface PointerAim {
  /** Angle courant, ou `null` dans la zone morte (le prochain point repart de zéro). */
  angle: number | null;
  /** Variation en tours, ramenée à [-0,5 ; 0,5]. */
  deltaTurns: number;
}

/** Ramène un écart d'angle à [-π ; π]. 179° → −179° devient un petit pas positif. */
export function wrapToHalfTurn(delta: number): number {
  return ((delta + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

/**
 * `dx` vers la droite, `dy` vers le bas. L'angle 0 est midi, le sens horaire est positif.
 * Le premier point hors zone morte ne tourne pas : il sert d'origine.
 */
export function accumulatePointerAngle(
  previousAngle: number | null,
  dx: number,
  dy: number,
  radius: number,
): PointerAim {
  const distance = Math.hypot(dx, dy);
  if (!(radius > 0) || distance < radius * POINTER_DEAD_ZONE) {
    return { angle: null, deltaTurns: 0 };
  }
  const angle = Math.atan2(dx, -dy);
  if (previousAngle === null) return { angle, deltaTurns: 0 };
  return { angle, deltaTurns: wrapToHalfTurn(angle - previousAngle) / TAU };
}

export interface PointerSteering {
  isDragging(): boolean;
  destroy(): void;
}

/** Pointer Events sur le volant : capture du pointeur, cumul des tours. */
export function attachPointerSteering(
  element: SVGSVGElement,
  onRotate: (deltaTurns: number) => void,
): PointerSteering {
  element.style.touchAction = 'none';
  let pointerId: number | null = null;
  let angle: number | null = null;

  const aimFrom = (event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    const radius = Math.min(rect.width, rect.height) * HUD_WHEEL_RADIUS_RATIO;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const aim = accumulatePointerAngle(angle, dx, dy, radius);
    angle = aim.angle;
    if (aim.deltaTurns !== 0) onRotate(aim.deltaTurns);
  };

  const onDown = (event: PointerEvent): void => {
    if (pointerId !== null) return;
    event.preventDefault();
    pointerId = event.pointerId;
    element.setPointerCapture(event.pointerId);
    angle = null;
    aimFrom(event);
  };

  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    aimFrom(event);
  };

  const end = (event: PointerEvent): void => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    pointerId = null;
    angle = null;
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
  };

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', end);
  element.addEventListener('lostpointercapture', end);

  return {
    isDragging: () => pointerId !== null,
    destroy() {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', end);
      element.removeEventListener('pointercancel', end);
      element.removeEventListener('lostpointercapture', end);
    },
  };
}
