/** Identifiants de vue, sans Three.js. */

export type ViewId = 'top' | 'cockpit' | 'chase';
export type TopOrientation = 'north' | 'car';

const ORDER: ViewId[] = ['top', 'cockpit', 'chase'];

/** Depuis l'arrière, V passe à dessus, puis habitacle, puis arrière. */
export function nextView(view: ViewId): ViewId {
  const index = ORDER.indexOf(view);
  return ORDER[(index + 1) % ORDER.length] ?? 'chase';
}

export function isViewId(value: unknown): value is ViewId {
  return value === 'top' || value === 'cockpit' || value === 'chase';
}

export function isTopOrientation(value: unknown): value is TopOrientation {
  return value === 'north' || value === 'car';
}
