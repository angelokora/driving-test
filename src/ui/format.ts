/** Textes du volant, en français, sans DOM. Positif = droite. */

/** Arrondi au centième, virgule décimale, sans zéro inutile. */
function formatHundredths(value: number): { text: string; hundredths: number } {
  const hundredths = Math.round(Math.abs(value) * 100);
  const whole = Math.floor(hundredths / 100);
  const frac = hundredths % 100;
  if (frac === 0) return { text: String(whole), hundredths };
  if (frac % 10 === 0) return { text: `${whole},${frac / 10}`, hundredths };
  return { text: `${whole},${String(frac).padStart(2, '0')}`, hundredths };
}

export function formatTurns(value: number): string {
  const { text, hundredths } = formatHundredths(value);
  if (hundredths === 0) return 'droit';
  const direction = value > 0 ? 'à droite' : 'à gauche';
  const unit = hundredths >= 200 ? 'tours' : 'tour';
  return `${text} ${unit} ${direction}`;
}

export function formatRoadAngle(radians: number): string {
  const degrees = Math.round((Math.abs(radians) * 180) / Math.PI);
  if (degrees === 0) return '0°';
  const direction = radians > 0 ? 'à droite' : 'à gauche';
  return `${degrees}° ${direction}`;
}

export function formatWheelLine(wheelTurns: number, atLimit: 'left' | 'right' | null): string {
  const base = `Volant : ${formatTurns(wheelTurns)}`;
  return atLimit ? `${base} (butée)` : base;
}

export function formatRoadLine(radians: number): string {
  return `Roues : ${formatRoadAngle(radians)}`;
}

export function formatBias(biasTurns: number): string {
  const { text, hundredths } = formatHundredths(biasTurns);
  if (hundredths === 0) return 'Cette voiture va droit';
  const side = biasTurns > 0 ? 'droite' : 'gauche';
  const unit = hundredths >= 200 ? 'tours' : 'tour';
  return `Cette voiture tire à ${side} (${text} ${unit})`;
}

/** Masqué de force pendant l'exercice qui cache la dérive (#17). */
export function shouldShowBias(showBias: boolean, exerciseHidesBias: boolean): boolean {
  return showBias && !exerciseHidesBias;
}
