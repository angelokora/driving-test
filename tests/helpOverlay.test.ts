import { describe, expect, it } from 'vitest';
import { HELP_DISMISSED_KEY, helpIsDismissed } from '../src/ui/helpOverlay';
import { formatCueProgress } from '../src/ui/instructionBanner';

describe('interface allégée', () => {
  it('affiche la progression « Consigne n / 10 »', () => {
    expect(formatCueProgress(3, 10)).toBe('Consigne 3 / 10');
  });

  it('ne réaffiche pas l’aide une fois fermée', () => {
    expect(HELP_DISMISSED_KEY).toBe('driving-test.help-dismissed');
    expect(helpIsDismissed(null)).toBe(false);
    expect(helpIsDismissed('1')).toBe(true);
    expect(helpIsDismissed('0')).toBe(false);
  });
});