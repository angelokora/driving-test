import { describe, expect, it } from 'vitest';
import { assetUrl } from '../src/scene/assets';

describe('assetUrl', () => {
  it('garde une seule barre avec la base /', () => {
    expect(assetUrl('assets/models/kiri86/kiri86.fbx', '/')).toBe('/assets/models/kiri86/kiri86.fbx');
    expect(assetUrl('/assets/models/kiri86/', '/')).toBe('/assets/models/kiri86/');
    expect(assetUrl('assets/models/kiri86/kiri86.fbx', '/')).not.toContain('//');
  });

  it('préfixe /driving-test/ sans double barre', () => {
    expect(assetUrl('assets/models/kiri86/kiri86.fbx', '/driving-test/')).toBe(
      '/driving-test/assets/models/kiri86/kiri86.fbx',
    );
    expect(assetUrl('/assets/textures/grass/grass004_Color.jpg', '/driving-test/')).toBe(
      '/driving-test/assets/textures/grass/grass004_Color.jpg',
    );
    expect(assetUrl('assets/models/kiri86/', '/driving-test')).toBe('/driving-test/assets/models/kiri86/');
    expect(assetUrl('assets/models/kiri86/kiri86.fbx', '/driving-test/')).not.toContain('//');
  });
});
