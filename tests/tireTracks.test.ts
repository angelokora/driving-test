import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import { WHEEL_LATERAL } from '../src/scene/car';
import { createTireTracks } from '../src/scene/tireTracks';
import { createVehicleState, integrateBicycle, bodyPoint, type VehicleState } from '../src/sim/vehicle';

function ribbonEnd(mesh: THREE.Mesh): { x: number; z: number } {
  const indexCount = mesh.geometry.drawRange.count;
  const pointCount = indexCount / 6 + 1;
  const position = mesh.geometry.getAttribute('position');
  const vertex = (pointCount - 1) * 2;
  return {
    x: (position.getX(vertex) + position.getX(vertex + 1)) / 2,
    z: (position.getZ(vertex) + position.getZ(vertex + 1)) / 2,
  };
}

function ribbon(tracks: ReturnType<typeof createTireTracks>, index: number): THREE.Mesh {
  const child = tracks.object.children[index];
  if (!(child instanceof THREE.Mesh)) throw new Error('ruban attendu');
  return child;
}

describe('traces de pneus', () => {
  it('ajoute un segment tous les 0,2 m et réutilise le buffer', () => {
    const tracks = createTireTracks();
    const rear = ribbon(tracks, 2);
    const attribute = rear.geometry.getAttribute('position');
    const state = createVehicleState();
    tracks.update(state, 0, true);
    expect(rear.geometry.drawRange.count).toBe(0);

    tracks.update({ ...state, z: 0.2 }, 0.2, true);
    expect(rear.geometry.drawRange.count).toBe(6);
    expect(attribute.getZ(2)).toBeCloseTo(0.2);
    expect(rear.geometry.getAttribute('position')).toBe(attribute);
  });

  it('masquer arrête l’enregistrement, effacer vide les traces', () => {
    const tracks = createTireTracks();
    const rear = ribbon(tracks, 2);
    const state = createVehicleState();
    tracks.update(state, 0, false);
    tracks.update({ ...state, z: 1 }, 1, false);
    expect(rear.geometry.drawRange.count).toBe(0);

    tracks.update({ ...state, z: 1 }, 1, true);
    tracks.update({ ...state, z: 1.2 }, 1.2, true);
    expect(rear.geometry.drawRange.count).toBe(6);
    tracks.clear();
    expect(rear.geometry.drawRange.count).toBe(0);
  });

  it('en virage à droite, la roue arrière intérieure passe à l’intérieur de la roue avant', () => {
    const angle = Math.atan(DEFAULTS.vehicle.wheelbase / 3.44);
    const radius = DEFAULTS.vehicle.wheelbase / Math.tan(angle);
    let state: VehicleState = { ...createVehicleState(), speed: 1 };
    const tracks = createTireTracks();
    let distance = 0;
    tracks.update(state, distance, true);
    for (let step = 0; step < 12; step++) {
      state = integrateBicycle(state, angle, 0.2, DEFAULTS.vehicle.wheelbase);
      distance += 0.2;
      tracks.update(state, distance, true);
    }

    const frontMesh = ribbon(tracks, 1);
    const rearMesh = ribbon(tracks, 3);
    const frontPoint = ribbonEnd(frontMesh);
    const rearPoint = ribbonEnd(rearMesh);
    const centerX = bodyPoint({ x: 0, z: 0, heading: 0 }, -radius, 0).x;
    const frontDistance = Math.hypot(frontPoint.x - centerX, frontPoint.z);
    const rearDistance = Math.hypot(rearPoint.x - centerX, rearPoint.z);
    expect(rearDistance).toBeLessThan(frontDistance);
    expect(WHEEL_LATERAL).toBeGreaterThan(0);
  });
});
