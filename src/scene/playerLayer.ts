import * as THREE from 'three';

/** Calque de la voiture de l'élève. Le rétroviseur ne le voit pas. */
export const PLAYER_LAYER = 1;

export function markPlayerOnly(root: THREE.Object3D): void {
  root.traverse((object) => {
    object.layers.set(PLAYER_LAYER);
  });
}

/** La vue principale et les lumières continuent de voir la voiture. */
export function showPlayerTo(camera: THREE.Camera, scene: THREE.Scene): void {
  camera.layers.enable(PLAYER_LAYER);
  scene.traverse((object) => {
    if (object instanceof THREE.Light) object.layers.enable(PLAYER_LAYER);
  });
}
