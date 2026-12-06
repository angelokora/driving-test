import { describe, expect, it } from 'vitest';
import {
  formatBias,
  formatRoadAngle,
  formatRoadLine,
  formatTurns,
  formatWheelLine,
  shouldShowBias,
} from '../src/ui/format';

describe('formatTurns', () => {
  it('affiche les quarts de tour au centième, sans zéro inutile', () => {
    expect(formatTurns(0)).toBe('droit');
    expect(formatTurns(0.004)).toBe('droit');
    expect(formatTurns(0.25)).toBe('0,25 tour à droite');
    expect(formatTurns(-0.5)).toBe('0,5 tour à gauche');
    expect(formatTurns(0.3)).toBe('0,3 tour à droite');
    expect(formatTurns(-0.75)).toBe('0,75 tour à gauche');
    expect(formatTurns(1)).toBe('1 tour à droite');
    expect(formatTurns(1.25)).toBe('1,25 tour à droite');
    expect(formatTurns(-1.5)).toBe('1,5 tour à gauche');
    expect(formatTurns(2)).toBe('2 tours à droite');
  });

  it('ajoute butée et l’angle des roues au degré près', () => {
    expect(formatWheelLine(1.5, 'right')).toBe('Volant : 1,5 tour à droite (butée)');
    expect(formatWheelLine(0, null)).toBe('Volant : droit');
    expect(formatRoadAngle((12 * Math.PI) / 180)).toBe('12° à droite');
    expect(formatRoadAngle((-12 * Math.PI) / 180)).toBe('12° à gauche');
    expect(formatRoadAngle(0)).toBe('0°');
    expect(formatRoadLine((12 * Math.PI) / 180)).toBe('Roues : 12° à droite');
  });

  it('décrit la dérive et la masque pendant l’exercice', () => {
    expect(formatBias(-0.12)).toBe('Cette voiture tire à gauche (0,12 tour)');
    expect(formatBias(0.12)).toBe('Cette voiture tire à droite (0,12 tour)');
    expect(formatBias(0.2)).toBe('Cette voiture tire à droite (0,2 tour)');
    expect(formatBias(0)).toBe('Cette voiture va droit');
    expect(shouldShowBias(true, false)).toBe(true);
    expect(shouldShowBias(true, true)).toBe(false);
    expect(shouldShowBias(false, false)).toBe(false);
  });
});
