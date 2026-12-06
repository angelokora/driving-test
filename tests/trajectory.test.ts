import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTrajectory } from '../src/scene/trajectory';
import { createVehicleState } from '../src/sim/vehicle';

describe('dessin de la trajectoire', () => {
  it('réutilise le même buffer d’une image à l’autre', () => {
    const trajectory = createTrajectory();
    const line = trajectory.object.children[0];
    if (!(line instanceof THREE.Line)) throw new Error('ligne attendue');
    const attribute = line.geometry.getAttribute('position');
    const state = createVehicleState();
    trajectory.update(state, 0.2, true);
    trajectory.update(state, -0.1, true);
    expect(line.geometry.getAttribute('position')).toBe(attribute);
    expect(attribute.count).toBe(61);
  });
});
