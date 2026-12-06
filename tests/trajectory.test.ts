import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTrajectory } from '../src/scene/trajectory';
import { createVehicleState } from '../src/sim/vehicle';

describe('dessin de la trajectoire', () => {
  it('réutilise le même buffer d’une image à l’autre', () => {
    const trajectory = createTrajectory();
    const band = trajectory.object.children[0];
    if (!(band instanceof THREE.Mesh)) throw new Error('ruban attendu');
    const attribute = band.geometry.getAttribute('position');
    const state = createVehicleState();
    trajectory.update(state, 0.2, true);
    trajectory.update(state, -0.1, true);
    expect(band.geometry.getAttribute('position')).toBe(attribute);
    expect(attribute.count).toBe(122);
  });
});
