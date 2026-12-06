import * as THREE from 'three';
import {
  MIRROR_ASPECT,
  MIRROR_HEIGHT_PX,
  MIRROR_WIDTH,
  mirrorVerticalFov,
  placeRearMirror,
} from '../cameras/mirrorCamera';
import type { VehiclePose } from '../sim/vehicle';

export interface MirrorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MirrorOverlay {
  capture(world: THREE.Scene, pose: VehiclePose): void;
  present(rect: MirrorRect): void;
  dispose(): void;
}

/** Inverse l'image gauche-droite sans toucher à la projection. */
export function flipHorizontalUvs(geometry: THREE.BufferGeometry): void {
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setX(index, 1 - (uv.getX(index) ?? 0));
  }
  uv.needsUpdate = true;
}

/**
 * Rendu basse résolution, puis passe orthographique dans le rectangle du cadre.
 * Les ombres sont coupées le temps de cette passe pour limiter les draw calls.
 */
export function createMirrorOverlay(renderer: THREE.WebGLRenderer): MirrorOverlay {
  const camera = new THREE.PerspectiveCamera(mirrorVerticalFov(), MIRROR_ASPECT, 0.1, 220);
  camera.layers.set(0);

  const target = new THREE.WebGLRenderTarget(MIRROR_WIDTH, MIRROR_HEIGHT_PX);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  target.texture.minFilter = THREE.LinearFilter;
  target.texture.magFilter = THREE.LinearFilter;
  target.texture.generateMipmaps = false;

  const geometry = new THREE.PlaneGeometry(2, 2);
  flipHorizontalUvs(geometry);
  const material = new THREE.MeshBasicMaterial({
    map: target.texture,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(geometry, material);
  const overlay = new THREE.Scene();
  overlay.add(quad);
  const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  overlayCamera.position.z = 1;

  const bufferSize = new THREE.Vector2();

  return {
    capture(world, pose) {
      placeRearMirror(camera, pose);
      const shadows = renderer.shadowMap.enabled;
      renderer.getDrawingBufferSize(bufferSize);
      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, MIRROR_WIDTH, MIRROR_HEIGHT_PX);
      renderer.shadowMap.enabled = false;
      renderer.clear();
      renderer.render(world, camera);
      renderer.shadowMap.enabled = shadows;
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, bufferSize.x, bufferSize.y);
    },
    present(rect) {
      const pixelRatio = renderer.getPixelRatio();
      const canvas = renderer.domElement.getBoundingClientRect();
      renderer.getDrawingBufferSize(bufferSize);
      const x = Math.round((rect.x - canvas.left) * pixelRatio);
      const y = Math.round((canvas.bottom - (rect.y + rect.height)) * pixelRatio);
      const width = Math.max(1, Math.round(rect.width * pixelRatio));
      const height = Math.max(1, Math.round(rect.height * pixelRatio));
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setViewport(x, y, width, height);
      renderer.setScissor(x, y, width, height);
      renderer.render(overlay, overlayCamera);
      renderer.autoClear = autoClear;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, bufferSize.x, bufferSize.y);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      target.dispose();
    },
  };
}
