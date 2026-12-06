import { describe, expect, it } from 'vitest';
import loopSource from '../src/sim/loop.ts?raw';
import predictSource from '../src/sim/predict.ts?raw';
import steeringSource from '../src/sim/steering.ts?raw';
import trackSource from '../src/sim/track.ts?raw';
import vehicleSource from '../src/sim/vehicle.ts?raw';

const sources: Record<string, string> = {
  'loop.ts': loopSource,
  'predict.ts': predictSource,
  'steering.ts': steeringSource,
  'track.ts': trackSource,
  'vehicle.ts': vehicleSource,
};

const forbidden = [/from ['"]three['"]/, /from ['"]three\//, /\bdocument\b/, /\bwindow\b/, /\blocalStorage\b/];

describe('frontière de src/sim', () => {
  it("n'importe ni Three.js ni le DOM", () => {
    for (const [name, source] of Object.entries(sources)) {
      for (const pattern of forbidden) {
        expect(source, `${name} ${pattern}`).not.toMatch(pattern);
      }
    }
  });
});
