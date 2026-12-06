import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';

describe('defaults', () => {
  it('1 tour de volant donne 24° aux roues avec la démultiplication par défaut', () => {
    expect(360 / DEFAULTS.steering.steeringRatio).toBe(24);
  });
});
