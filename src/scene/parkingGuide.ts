import * as THREE from 'three';
import type { Obb } from '../sim/obb';

export interface ParkingGuide {
  object: THREE.Group;
  update(spot: Obb | null): void;
}

/** Rectangle translucide de la place. Géométrie allouée une fois. */
export function createParkingGuide(): ParkingGuide {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffb020,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  group.add(mesh);
  group.visible = false;

  return {
    object: group,
    update(spot) {
      if (!spot) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(spot.x, 0.04, spot.z);
      group.rotation.y = spot.heading;
      mesh.scale.set(spot.halfWidth * 2, spot.halfLength * 2, 1);
    },
  };
}
