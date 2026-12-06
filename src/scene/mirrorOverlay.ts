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

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MirrorViewport {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Rectangle du cadre, en pixels CSS. Three.js applique lui-même le pixelRatio. */
export function mirrorViewport(rect: MirrorRect, canvas: ScreenRect): MirrorViewport {
  return {
    x: rect.x - canvas.left,
    y: canvas.height - (rect.y - canvas.top) - rect.height,
    width: rect.width,
    height: rect.height,
  };
}

export interface MirrorRenderer {
  autoClear: boolean;
  shadowMap: { enabled: boolean };
  domElement: { getBoundingClientRect(): ScreenRect };
  getViewport(target: THREE.Vector4): THREE.Vector4;
  setViewport(x: number, y: number, width: number, height: number): void;
  getScissor(target: THREE.Vector4): THREE.Vector4;
  setScissor(x: number, y: number, width: number, height: number): void;
  getScissorTest(): boolean;
  setScissorTest(enable: boolean): void;
  getRenderTarget(): THREE.WebGLRenderTarget | null;
  setRenderTarget(target: THREE.WebGLRenderTarget | null): void;
  clear(): void;
  render(scene: THREE.Object3D, camera: THREE.Camera): void;
}

export interface MirrorOverlay {
  capture(world: THREE.Scene, pose: VehiclePose): void;
  present(rect: MirrorRect): void;
  dispose(): void;
}

interface RendererState {
  viewport: THREE.Vector4;
  scissor: THREE.Vector4;
  scissorTest: boolean;
  autoClear: boolean;
  renderTarget: THREE.WebGLRenderTarget | null;
  shadows: boolean;
}

function readState(renderer: MirrorRenderer): RendererState {
  return {
    viewport: renderer.getViewport(new THREE.Vector4()),
    scissor: renderer.getScissor(new THREE.Vector4()),
    scissorTest: renderer.getScissorTest(),
    autoClear: renderer.autoClear,
    renderTarget: renderer.getRenderTarget(),
    shadows: renderer.shadowMap.enabled,
  };
}

function restoreState(renderer: MirrorRenderer, state: RendererState): void {
  renderer.shadowMap.enabled = state.shadows;
  renderer.setRenderTarget(state.renderTarget);
  renderer.setViewport(state.viewport.x, state.viewport.y, state.viewport.z, state.viewport.w);
  renderer.setScissor(state.scissor.x, state.scissor.y, state.scissor.z, state.scissor.w);
  renderer.setScissorTest(state.scissorTest);
  renderer.autoClear = state.autoClear;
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
export function createMirrorOverlay(renderer: MirrorRenderer): MirrorOverlay {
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

  return {
    capture(world, pose) {
      const state = readState(renderer);
      placeRearMirror(camera, pose);
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, camera);
      restoreState(renderer, state);
    },
    present(rect) {
      const state = readState(renderer);
      const view = mirrorViewport(rect, renderer.domElement.getBoundingClientRect());
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setViewport(view.x, view.y, view.width, view.height);
      renderer.setScissor(view.x, view.y, view.width, view.height);
      renderer.render(overlay, overlayCamera);
      restoreState(renderer, state);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      target.dispose();
    },
  };
}
