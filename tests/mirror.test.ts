import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COCKPIT_ROOF_FORWARD } from '../src/cameras/cockpitCamera';
import { MIRROR_ASPECT, MIRROR_HEIGHT, rearMirrorView } from '../src/cameras/mirrorCamera';
import {
  createMirrorOverlay,
  flipHorizontalUvs,
  mirrorViewport,
  type MirrorRenderer,
} from '../src/scene/mirrorOverlay';
import { markPlayerOnly, PLAYER_LAYER, showPlayerTo } from '../src/scene/playerLayer';
import { bodyPoint, type VehiclePose } from '../src/sim/vehicle';
import { HELP_TEXT } from '../src/ui/helpOverlay';

describe('rétroviseur', () => {
  it('place la caméra au milieu du pare-brise, regard vers l’arrière', () => {
    const pose: VehiclePose = { x: 10, z: 4, heading: 0.4 };
    const view = rearMirrorView(pose);
    const eye = bodyPoint(pose, 0, COCKPIT_ROOF_FORWARD);
    expect(view.x).toBeCloseTo(eye.x, 5);
    expect(view.z).toBeCloseTo(eye.z, 5);
    expect(view.y).toBeCloseTo(MIRROR_HEIGHT);
    expect(pose).toEqual({ x: 10, z: 4, heading: 0.4 });

    const dx = view.lookX - view.x;
    const dz = view.lookZ - view.z;
    const forwardX = Math.sin(pose.heading);
    const forwardZ = Math.cos(pose.heading);
    expect(dx * forwardX + dz * forwardZ).toBeLessThan(0);
    expect(dx * forwardZ - dz * forwardX).toBeCloseTo(0, 5);
    expect(view.lookY).toBeLessThan(view.y);

    const vertical = (view.fov * Math.PI) / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * MIRROR_ASPECT);
    expect((horizontal * 180) / Math.PI).toBeCloseTo(50, 5);
  });

  it('inverse les UV horizontalement', () => {
    const geometry = new THREE.PlaneGeometry(2, 2);
    const before = geometry.getAttribute('uv').clone();
    flipHorizontalUvs(geometry);
    const uv = geometry.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      expect((uv.getX(index) ?? 0) + (before.getX(index) ?? 0)).toBeCloseTo(1);
    }
  });

  it('exclut la voiture de l’élève du calque vu par le rétroviseur', () => {
    const scene = new THREE.Scene();
    const light = new THREE.DirectionalLight();
    scene.add(light);
    const main = new THREE.PerspectiveCamera();
    showPlayerTo(main, scene);
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    car.add(body);
    markPlayerOnly(car);
    const mirror = new THREE.PerspectiveCamera();
    const playerLayer = new THREE.Layers();
    playerLayer.set(PLAYER_LAYER);
    expect(body.layers.test(playerLayer)).toBe(true);
    expect(mirror.layers.test(body.layers)).toBe(false);
    expect(main.layers.test(body.layers)).toBe(true);
    expect(light.layers.test(body.layers)).toBe(true);
  });

  it('calcule le viewport en pixels CSS, sans pixelRatio', () => {
    const rect = { x: 16, y: 80, width: 280, height: 90 };
    const canvas = { left: 8, top: 12, width: 1440, height: 900 };
    const expected = {
      x: 16 - 8,
      y: 900 - (80 - 12) - 90,
      width: 280,
      height: 90,
    };
    const view = mirrorViewport(rect, canvas);
    expect(view).toEqual(expected);
    for (const pixelRatio of [2, 3]) {
      expect(view).not.toEqual({
        x: expected.x * pixelRatio,
        y: expected.y * pixelRatio,
        width: expected.width * pixelRatio,
        height: expected.height * pixelRatio,
      });
    }
  });

  it('rend le rétroviseur puis restaure viewport, scissor et autoClear', () => {
    const renderer = fakeRenderer();
    const overlay = createMirrorOverlay(renderer);
    const before = snapshot(renderer);
    overlay.capture(new THREE.Scene(), { x: 0, z: 0, heading: 0 });
    expect(renderer.viewportSets).not.toContainEqual([0, 0, 480, 160]);
    const rect = { x: 20, y: 40, width: 300, height: 100 };
    overlay.present(rect);
    const view = mirrorViewport(rect, { left: 0, top: 0, width: 800, height: 600 });
    expect(renderer.viewportSets).toContainEqual([view.x, view.y, view.width, view.height]);
    expect(snapshot(renderer)).toEqual(before);
    overlay.dispose();
  });

  it('mentionne la touche M dans l’aide', () => {
    expect(HELP_TEXT).toContain('M affiche le rétroviseur');
    expect(HELP_TEXT).not.toContain('M replace');
  });
});

function fakeRenderer(): MirrorRenderer & { viewportSets: number[][] } {
  const viewport = new THREE.Vector4(0, 0, 800, 600);
  const scissor = new THREE.Vector4(4, 5, 120, 40);
  let scissorTest = true;
  let renderTarget: THREE.WebGLRenderTarget | null = null;
  const viewportSets: number[][] = [];
  return {
    autoClear: true,
    shadowMap: { enabled: true },
    domElement: {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    },
    viewportSets,
    getViewport(target) {
      return target.copy(viewport);
    },
    setViewport(x, y, width, height) {
      viewport.set(x, y, width, height);
      viewportSets.push([x, y, width, height]);
    },
    getScissor(target) {
      return target.copy(scissor);
    },
    setScissor(x, y, width, height) {
      scissor.set(x, y, width, height);
    },
    getScissorTest: () => scissorTest,
    setScissorTest(enabled) {
      scissorTest = enabled;
    },
    getRenderTarget: () => renderTarget,
    setRenderTarget(target) {
      renderTarget = target;
    },
    clear() {},
    render() {},
  };
}

function snapshot(renderer: MirrorRenderer) {
  const viewport = renderer.getViewport(new THREE.Vector4());
  const scissor = renderer.getScissor(new THREE.Vector4());
  return {
    autoClear: renderer.autoClear,
    scissorTest: renderer.getScissorTest(),
    renderTarget: renderer.getRenderTarget(),
    viewport: [viewport.x, viewport.y, viewport.z, viewport.w],
    scissor: [scissor.x, scissor.y, scissor.z, scissor.w],
  };
}
