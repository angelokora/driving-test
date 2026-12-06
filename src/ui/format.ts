/** Textes du volant, en français, sans DOM. Positif = droite. */

export function formatTurns(value: number): string {
  const tenths = Math.round(Math.abs(value) * 10);
  if (tenths === 0) return 'droit';
  const direction = value > 0 ? 'à droite' : 'à gauche';
  const amount = tenths % 10 === 0 ? String(tenths / 10) : `${Math.floor(tenths / 10)},${tenths % 10}`;
  const unit = tenths >= 20 ? 'tours' : 'tour';
  return `${amount} ${unit} ${direction}`;
}

export function formatRoadAngle(radians: number): string {
  const degrees = Math.round((Math.abs(radians) * 180) / Math.PI);
  if (degrees === 0) return '0°';
  const direction = radians > 0 ? 'à droite' : 'à gauche';
  return `${degrees}° ${direction}`;
}

export function formatWheelLine(wheelTurns: number, atLimit: 'left' | 'right' | null): string {
  const base = `Volant : ${formatTurns(wheelTurns)}`;
  return atLimit ? `${base} — butée` : base;
}

export function formatRoadLine(radians: number): string {
  return `Roues : ${formatRoadAngle(radians)}`;
}

export function formatBias(biasTurns: number): string {
  const hundredths = Math.round(Math.abs(biasTurns) * 100);
  if (hundredths === 0) return 'Cette voiture va droit';
  const amount = `${Math.floor(hundredths / 100)},${String(hundredths % 100).padStart(2, '0')}`;
  const side = biasTurns > 0 ? 'droite' : 'gauche';
  const unit = hundredths >= 200 ? 'tours' : 'tour';
  return `Cette voiture tire à ${side} (${amount} ${unit})`;
}

/** Masqué de force pendant l'exercice qui cache la dérive (#17). */
export function shouldShowBias(showBias: boolean, exerciseHidesBias: boolean): boolean {
  return showBias && !exerciseHidesBias;
}
