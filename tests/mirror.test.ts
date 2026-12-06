import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COCKPIT_ROOF_FORWARD } from '../src/cameras/cockpitCamera';
import { MIRROR_ASPECT, MIRROR_HEIGHT, rearMirrorView } from '../src/cameras/mirrorCamera';
import { flipHorizontalUvs } from '../src/scene/mirrorOverlay';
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

  it('mentionne la touche M dans l’aide', () => {
    expect(HELP_TEXT).toContain('M affiche le rétroviseur');
    expect(HELP_TEXT).not.toContain('M replace');
  });
});
