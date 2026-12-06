import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/ui/credits';

describe('crédits', () => {
  it('attribue la Kiri 86 en CC BY 4.0 avec son auteur et sa source', () => {
    const kiri = CREDITS.find((entry) => entry.asset === 'Kiri 86');
    expect(kiri?.author).toContain('Daniel Zhabotinsky');
    expect(kiri?.url).toBe(
      'https://sketchfab.com/3d-models/kiri-86-low-poly-model-5c17c582ef9549798f694b660feea42a',
    );
    expect(kiri?.license).toBe('CC BY 4.0');
    expect(kiri?.licenseUrl).toContain('creativecommons.org/licenses/by/4.0');
  });

  it('donne un auteur, un lien et une licence à chaque asset', () => {
    expect(CREDITS.map((entry) => entry.asset)).toEqual(['Kiri 86', 'Car Kit 3.1', 'Asphalt 031', 'Grass 004']);
    for (const entry of CREDITS) {
      expect(entry.author.length).toBeGreaterThan(0);
      expect(entry.url.startsWith('https://')).toBe(true);
      expect(entry.license.length).toBeGreaterThan(0);
      expect(entry.licenseUrl.startsWith('https://')).toBe(true);
    }
  });
});
